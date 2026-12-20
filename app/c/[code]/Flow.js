'use client';
// 부모님 화면 — 표지 → 기본정보 → 문서 한 장씩(읽고·고르고·서명) → 전체 확인 → 제출 → PDF 저장
import { useEffect, useMemo, useRef, useState } from 'react';
import SignaturePad from '../../components/SignaturePad';
import { Blocks, Fields } from '../../components/DocParts';
import { activeDocs, checkDoc, summarize, TAG_COLOR } from '../../lib/docs';
import { classList } from '../../lib/settings';

const EMPTY_BASE = { child: '', gender: '', birth: '', cls: '', addr: '', parent: '', relation: '', phone: '', em1: { name: '', rel: '', tel: '' }, em2: { name: '', rel: '', tel: '' } };

function baseProblem(b) {
  if (!b.child.trim()) return '아이 이름을 적어 주세요.';
  if (!b.gender) return '아이 성별을 골라 주세요.';
  if (!b.birth) return '아이 생년월일을 넣어 주세요.';
  if (!b.parent.trim()) return '보호자 이름을 적어 주세요.';
  if (!b.relation) return '아이와의 관계를 골라 주세요.';
  if (!/^01\d-?\d{3,4}-?\d{4}$/.test(b.phone.replace(/\s/g, ''))) return '보호자 휴대폰 번호를 확인해 주세요. (예: 010-1234-5678)';
  if (!b.em1.name.trim() || !b.em1.tel.trim()) return '비상연락처를 한 분 이상 적어 주세요.';
  return '';
}

export default function Flow({ code }) {
  const [rawInst, setInst] = useState(null);
  const [local, setLocal] = useState(false);
  const [err, setErr] = useState('');
  const [step, setStep] = useState('cover'); // cover · base · 0..n-1 · review · done
  const [base, setBase] = useState(EMPTY_BASE);
  const [ans, setAns] = useState({});
  const [signs, setSigns] = useState({});
  const [fromReview, setFromReview] = useState(false);
  const [msg, setMsg] = useState('');
  const [allOk, setAllOk] = useState(false);
  const [pemail, setPemail] = useState('');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);
  const loaded = useRef(false);
  // 아이 반을 얹어 두면 특별활동이 그 반 것만 보인다
  const inst = useMemo(() => (rawInst ? { ...rawInst, kidCls: base.cls } : null), [rawInst, base.cls]);
  const KEY = 'econsent.' + code;

  useEffect(() => {
    fetch('/api/inst?c=' + code)
      .then((r) => r.json())
      .then((o) => {
        if (o.error) setErr(o.error);
        else {
          setInst(o.inst);
          setLocal(Boolean(o.local));
        }
      })
      .catch(() => setErr('인터넷 연결을 확인해 주세요.'));
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && !s.done) {
        setBase({ ...EMPTY_BASE, ...s.base });
        setAns(s.ans || {});
        setSigns(s.signs || {});
        if (s.step !== undefined && s.step !== 'done') setStep(s.step);
      }
    } catch (e) {}
    loaded.current = true;
  }, [code]);

  // 이 휴대폰에 임시 저장 (중간에 나가도 이어서)
  useEffect(() => {
    if (!loaded.current || step === 'done') return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ base, ans, signs, step }));
    } catch (e) {}
  }, [base, ans, signs, step]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setMsg('');
  }, [step]);

  const docs = useMemo(() => (inst ? activeDocs(inst) : []), [inst]);
  const n = docs.length;
  const idx = typeof step === 'number' ? step : -1;
  const doc = idx >= 0 ? docs[idx] : null;
  const progress = step === 'cover' ? 0 : step === 'base' ? 1 : idx >= 0 ? idx + 2 : n + 2;
  const prevSign = (() => {
    // 이어 쓰기로 다시 열 때는 어린이집 정보(docs)가 오기 전에 한 번 그려지므로 빈 칸을 건너뛴다
    for (let i = idx - 1; i >= 0; i -= 1) if (docs[i] && signs[docs[i].id]) return signs[docs[i].id];
    return Object.values(signs).find(Boolean) || '';
  })();

  // 원장님이 그사이 문서를 꺼서 이어 쓸 장이 없어졌으면 전체 확인으로
  useEffect(() => {
    if (inst && typeof step === 'number' && step >= docs.length) setStep(docs.length ? 'review' : 'base');
  }, [inst, step, docs.length]);

  if (err) return <div className="wrap"><div className="card center"><h2>링크를 열지 못했어요</h2><p>{err}</p></div></div>;
  if (!inst) return <div className="wrap"><div className="card center">불러오는 중…</div></div>;

  const year = inst.year || 2027;
  const go = (s) => setStep(s);

  const nextDoc = () => {
    const p = checkDoc(doc, inst, ans[doc.id] || {}, Boolean(signs[doc.id]));
    if (p) return setMsg(p);
    if (fromReview) {
      setFromReview(false);
      return go('review');
    }
    go(idx + 1 < n ? idx + 1 : 'review');
  };

  async function submit() {
    if (!allOk) return setMsg('「모든 내용을 확인했습니다」에 체크해 주세요.');
    for (let i = 0; i < n; i += 1) {
      const p = checkDoc(docs[i], inst, ans[docs[i].id] || {}, Boolean(signs[docs[i].id]));
      if (p) {
        setMsg(`${i + 1}번 「${docs[i].title}」: ${p}`);
        return;
      }
    }
    setMsg('');
    try {
      const at = new Date().toISOString();
      const id = at.replace(/[-:.TZ]/g, '').slice(2, 12) + Math.random().toString(36).slice(2, 6);
      const summary = docs.map((d) => summarize(d, inst, ans[d.id] || {}));
      const { makeConsentPdf } = await import('../../lib/pdf');
      const blob = await makeConsentPdf({ inst, base, docs, ans, signs, at, id, summary, onProgress: (a, b) => setBusy(`동의서 PDF 만드는 중… (${a}/${b}쪽)`) });
      const fileUrl = URL.createObjectURL(blob);
      setBusy('어린이집으로 보내는 중…');
      const body = { code, child: base.child, cls: base.cls, parent: base.parent, relation: base.relation, phone: base.phone, parentEmail: pemail, summary: docs.map((d, i) => ({ no: i + 1, title: d.title, result: summary[i] })) };
      if (local) {
        body.pdfBase64 = await new Promise((res) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result).split(',')[1]);
          fr.readAsDataURL(blob);
        });
      } else {
        const { upload } = await import('@vercel/blob/client');
        const up = await upload(`sub/${code}/${id}.pdf`, blob, { access: 'public', handleUploadUrl: '/api/upload', contentType: 'application/pdf' });
        body.pdfUrl = up.url;
      }
      const r = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const o = await r.json();
      if (!r.ok) throw new Error(o.error || '제출하지 못했어요.');
      setResult({ ...o, fileUrl, fileName: `${year}_입소동의서_${base.child}.pdf`, at });
      try {
        localStorage.setItem(KEY, JSON.stringify({ done: true, at }));
      } catch (e) {}
      setBusy('');
      go('done');
    } catch (e) {
      setBusy('');
      setMsg('제출하지 못했어요: ' + (e.message || e) + ' — 잠시 뒤 다시 눌러 주세요.');
    }
  }

  const Head = () => (
    <header className="top">
      <div className="topin">
        <span className="brand">{inst.center}</span>
        <span className="topt">{year} 입소서류 전자 동의서</span>
      </div>
      {step !== 'cover' && step !== 'done' ? (
        <div className="prog">
          <div className="bar" style={{ width: `${Math.round((progress / (n + 2)) * 100)}%` }} />
          <span>{idx >= 0 ? `${idx + 1} / ${n}` : step === 'base' ? '기본 정보' : '전체 확인'}</span>
        </div>
      ) : null}
    </header>
  );

  return (
    <>
      <Head />
      <main className="wrap">
        {step === 'cover' && (
          <section className="card cover">
            <div className="seal">📝</div>
            <div className="kicker">{inst.center}</div>
            <h1>
              {year} 입소서류
              <br />
              전자 동의서
            </h1>
            <p className="lead">종이 서류 대신 휴대폰으로 한 장씩 읽고, 고르고, 서명하면 끝나요.</p>
            <ul className="facts">
              <li><b>문서 {n}장</b> · 약 10분</li>
              <li>한 장마다 <b>이 문서를 받는 이유(법적 근거)</b>를 함께 보여 드려요</li>
              <li>서명은 한 번 쓰면 다음 장부터 <b>같은 서명 넣기</b>로 간편하게</li>
              <li>마지막에 <b>전체 내용을 확인</b>하고 제출해요</li>
              <li>제출하면 <b>원장님께 바로 전달</b>되고, <b>내 PDF</b>로도 보관할 수 있어요</li>
            </ul>
            <div className="prep">준비해 주세요: 아이 생년월일 · 비상연락처 · 알레르기 등 건강 정보</div>
            <button className="btn primary big" onClick={() => go('base')}>
              시작하기
            </button>
            <p className="tiny">중간에 나가도 이 휴대폰에서 다시 열면 이어서 쓸 수 있어요.</p>
          </section>
        )}

        {step === 'base' && (
          <section className="card">
            <div className="dochead">
              <span className="tag" style={{ background: '#334155' }}>기본 정보</span>
              <h2>아이와 보호자 정보</h2>
              <p className="why">한 번만 적으시면 모든 문서에 자동으로 들어가요.</p>
            </div>
            <div className="fields">
              <div className="grid2">
                <div className="field"><label className="flabel">아이 이름<i className="req">*</i></label><input value={base.child} onChange={(e) => setBase({ ...base, child: e.target.value })} placeholder="홍길동" /></div>
                <div className="field"><label className="flabel">생년월일<i className="req">*</i></label><input type="date" value={base.birth} onChange={(e) => setBase({ ...base, birth: e.target.value })} /></div>
              </div>
              <div className="field">
                <div className="flabel">성별<i className="req">*</i></div>
                <div className="chips">{['남', '여'].map((g) => <button type="button" key={g} className={base.gender === g ? 'on' : ''} onClick={() => setBase({ ...base, gender: g })}>{base.gender === g ? '✔ ' : ''}{g}</button>)}</div>
              </div>
              <div className="field">
                <div className="flabel">반</div>
                {classList(inst.classes).length ? (
                  <div className="chips">{classList(inst.classes).map((c) => <button type="button" key={c} className={base.cls === c ? 'on' : ''} onClick={() => setBase({ ...base, cls: c })}>{base.cls === c ? '✔ ' : ''}{c}</button>)}</div>
                ) : (
                  <input value={base.cls} onChange={(e) => setBase({ ...base, cls: e.target.value })} placeholder="예: 햇살반(만1세) — 모르시면 비워 두세요" />
                )}
              </div>
              <div className="field"><label className="flabel">주소</label><input value={base.addr} onChange={(e) => setBase({ ...base, addr: e.target.value })} placeholder="도로명 주소" /></div>
              <div className="grid2">
                <div className="field"><label className="flabel">보호자 이름<i className="req">*</i></label><input value={base.parent} onChange={(e) => setBase({ ...base, parent: e.target.value })} placeholder="서명하실 분" /></div>
                <div className="field"><label className="flabel">휴대폰<i className="req">*</i></label><input type="tel" value={base.phone} onChange={(e) => setBase({ ...base, phone: e.target.value })} placeholder="010-1234-5678" /></div>
              </div>
              <div className="field">
                <div className="flabel">아이와의 관계<i className="req">*</i></div>
                <div className="chips">{['모', '부', '조모', '조부', '기타 법정대리인'].map((g) => <button type="button" key={g} className={base.relation === g ? 'on' : ''} onClick={() => setBase({ ...base, relation: g })}>{base.relation === g ? '✔ ' : ''}{g}</button>)}</div>
              </div>
              {['em1', 'em2'].map((k, j) => (
                <div className="field" key={k}>
                  <div className="flabel">비상연락처 {j + 1}{j === 0 ? <i className="req">*</i> : ' (선택)'}</div>
                  <div className="rowin">
                    <input placeholder="이름" value={base[k].name} onChange={(e) => setBase({ ...base, [k]: { ...base[k], name: e.target.value } })} />
                    <input placeholder="관계" value={base[k].rel} onChange={(e) => setBase({ ...base, [k]: { ...base[k], rel: e.target.value } })} />
                    <input placeholder="전화번호" type="tel" value={base[k].tel} onChange={(e) => setBase({ ...base, [k]: { ...base[k], tel: e.target.value } })} />
                  </div>
                </div>
              ))}
            </div>
            {msg ? <div className="err">{msg}</div> : null}
            <div className="navbtns">
              <button className="btn ghost" onClick={() => go('cover')}>이전</button>
              <button className="btn primary" onClick={() => { const p = baseProblem(base); if (p) return setMsg(p); go(fromReview ? 'review' : 0); setFromReview(false); }}>다음</button>
            </div>
          </section>
        )}

        {doc && (
          <section className="card" key={doc.id}>
            <div className="dochead">
              <div className="docno">문서 {idx + 1} / {n}</div>
              <span className="tag" style={{ background: TAG_COLOR[doc.tag] }}>{doc.tag}</span>
              <h2>{doc.title}</h2>
              <p className="why">{doc.why}</p>
              <details className="basis">
                <summary>📖 이 문서를 받는 이유(근거) 보기</summary>
                <ul>{doc.basis.map((b) => <li key={b}>{b}</li>)}</ul>
              </details>
            </div>
            <Blocks blocks={doc.blocks(inst)} />
            <Fields doc={doc} inst={inst} v={ans[doc.id] || {}} set={(v) => setAns((a) => ({ ...a, [doc.id]: v }))} />
            <SignaturePad name={base.parent} value={signs[doc.id] || ''} prev={prevSign} onChange={(s) => setSigns((x) => ({ ...x, [doc.id]: s }))} />
            {msg ? <div className="err">{msg}</div> : null}
            <div className="navbtns">
              <button className="btn ghost" onClick={() => go(idx === 0 ? 'base' : idx - 1)}>이전</button>
              <button className="btn primary" onClick={nextDoc}>{fromReview ? '고친 내용 저장하고 확인 화면으로' : idx + 1 < n ? '서명 완료 · 다음 문서' : '서명 완료 · 전체 확인하기'}</button>
            </div>
          </section>
        )}

        {step === 'review' && (
          <section className="card">
            <div className="dochead">
              <span className="tag" style={{ background: '#1d4e89' }}>마지막 단계</span>
              <h2>전체 내용 확인</h2>
              <p className="why">적으신 내용을 한 번 더 살펴봐 주세요. 고칠 문서는 눌러서 바로 고칠 수 있어요.</p>
            </div>
            <div className="rv base" onClick={() => { setFromReview(true); go('base'); }}>
              <div className="rvt">아이·보호자 정보 <span className="edit">고치기 ›</span></div>
              <div className="rvs">{base.child} ({base.gender}, {base.birth}){base.cls ? ' · ' + base.cls : ''} · 보호자 {base.parent}({base.relation}) {base.phone}</div>
            </div>
            {docs.map((d, i) => {
              const p = checkDoc(d, inst, ans[d.id] || {}, Boolean(signs[d.id]));
              return (
                <div key={d.id} className={'rv' + (p ? ' bad' : '')} onClick={() => { setFromReview(true); go(i); }}>
                  <div className="rvt">
                    <span>{i + 1}. {d.title}</span>
                    <span className="edit">{p ? '⚠ 마저 쓰기 ›' : '고치기 ›'}</span>
                  </div>
                  <div className="rvrow">
                    <div className="rvs">{p || summarize(d, inst, ans[d.id] || {})}</div>
                    {signs[d.id] ? <img className="rvsign" src={signs[d.id]} alt="서명" /> : null}
                  </div>
                </div>
              );
            })}
            <div className="field" style={{ marginTop: 18 }}>
              <label className="flabel">내 메일로도 사본 받기 (선택)</label>
              <input type="email" value={pemail} onChange={(e) => setPemail(e.target.value)} placeholder="예: parent@gmail.com — 비워 두셔도 돼요" />
            </div>
            <label className={'field confirm' + (allOk ? ' on' : '')}>
              <input type="checkbox" checked={allOk} onChange={(e) => setAllOk(e.target.checked)} />
              <span>위 {n}장의 내용을 모두 확인했으며, 사실과 같음을 확인합니다.</span>
            </label>
            {msg ? <div className="err">{msg}</div> : null}
            {busy ? <div className="busy"><span className="spin" />{busy}</div> : null}
            <div className="navbtns">
              <button className="btn ghost" disabled={Boolean(busy)} onClick={() => go(n - 1)}>이전</button>
              <button className="btn primary" disabled={Boolean(busy)} onClick={submit}>제출하기</button>
            </div>
          </section>
        )}

        {step === 'done' && result && (
          <section className="card cover done">
            <div className="seal ok">✔</div>
            <h1>제출이 끝났어요</h1>
            <p className="lead">
              <b>{inst.center}</b> 원장님께 {base.child}의 입소서류 동의서({n}장)를 전달했어요.
              {result.copied ? <><br />입력하신 메일로도 사본을 보냈어요.</> : null}
            </p>
            <a className="btn primary big" href={result.fileUrl} download={result.fileName}>
              📄 내 동의서 PDF 저장하기
            </a>
            <p className="tiny">이 단추를 눌러 휴대폰에 꼭 저장해 두세요. 이 화면을 닫으면 다시 받을 수 없어요.</p>
            {!result.mailed ? <div className="warn">원장님 메일 전송이 늦어지고 있어요. 위 PDF를 저장해 어린이집에 직접 보내 주시면 더 확실해요.</div> : null}
            <ul className="facts small">
              <li>동의 내용을 바꾸고 싶으시면 언제든 어린이집에 말씀해 주세요.</li>
              <li>제출 기록은 개인정보 보호를 위해 30일 뒤 서버에서 자동으로 지워져요.</li>
            </ul>
          </section>
        )}
      </main>
    </>
  );
}

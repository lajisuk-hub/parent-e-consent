'use client';
// 원장님용 「동의서 내용 확인·고치기」 — 15장을 부모님이 보는 그대로 보여 주고, 글을 눌러 바로 고친다.
// 운영안내서 인터뷰 안에 끼워(embed=1) 쓰고, 「확정」하면 인터뷰에 알려 QR·링크를 보여 준다.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DOCS, TAG_COLOR } from '../../lib/docs';

const PLAIN = (e) => {
  e.preventDefault();
  const t = (e.clipboardData || window.clipboardData).getData('text/plain');
  document.execCommand('insertText', false, t);
};

// 다른 곳을 누를 때 저장(글자마다 저장하면 커서가 튐) · 붙여넣기는 글자만
function Edit({ value, orig, onSave, as: Tag = 'div', className = '', removable }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current) ref.current.innerText = value;
  }, [value]);
  const changed = value !== orig;
  const gone = removable && !String(value).trim();
  return (
    <span className={'edwrap' + (changed ? ' changed' : '') + (gone ? ' gone' : '')}>
      <Tag
        ref={ref}
        className={'ed ' + className}
        contentEditable
        suppressContentEditableWarning
        onPaste={PLAIN}
        onBlur={(e) => {
          const t = e.currentTarget.innerText.replace(/\n{3,}/g, '\n\n').trim();
          if (t !== value) onSave(t);
        }}
      />
      {gone ? <span className="gonemsg">이 줄은 빠져요</span> : null}
      {changed ? (
        <button type="button" className="undo" title="원래 글로" onClick={() => onSave(orig)}>
          ↺ 원래대로
        </button>
      ) : null}
    </span>
  );
}

export default function EditPage({ params, searchParams }) {
  const code = params.code;
  const key = searchParams?.k || '';
  const embed = searchParams?.embed === '1';
  const [inst, setInst] = useState(null);
  const [err, setErr] = useState('');
  const [custom, setCustom] = useState({});
  const [off, setOff] = useState([]);
  const [open, setOpen] = useState({});
  const [state, setState] = useState(''); // '' · saving · saved · error
  const [savedAt, setSavedAt] = useState('');
  const [done, setDone] = useState(false);
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const [err2, setErr2] = useState('');
  const dirty = useRef(false);
  const timer = useRef(null);
  const latest = useRef({ custom: {}, off: [] });

  useEffect(() => {
    fetch('/api/inst', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'get', code, key }) })
      .then((r) => r.json())
      .then((o) => {
        if (o.error) return setErr(o.error);
        setInst(o.inst);
        setCustom(o.inst.custom || {});
        setOff(o.inst.off || []);
        latest.current = { custom: o.inst.custom || {}, off: o.inst.off || [] };
      })
      .catch(() => setErr('인터넷 연결을 확인해 주세요.'));
  }, [code, key]);

  // 창을 닫거나 인터뷰 화면이 다시 그려질 때 아직 안 보낸 고침이 있으면 마저 보낸다
  useEffect(() => {
    const flush = () => {
      if (!dirty.current || !inst) return;
      const { createdAt, updatedAt, email, ...rest } = inst;
      const body = JSON.stringify({ action: 'update', code, key, email: inst.email, settings: { ...rest, custom: latest.current.custom, off: latest.current.off } });
      try { navigator.sendBeacon('/api/inst', new Blob([body], { type: 'application/json' })); dirty.current = false; } catch (e) {}
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [inst, code, key]);

  const parentUrl = typeof window !== 'undefined' ? `${window.location.origin}/c/${code}` : '';
  useEffect(() => {
    if (!done || !parentUrl) return;
    import('qrcode').then((Q) => Q.toDataURL(parentUrl, { width: 600, margin: 2, color: { dark: '#13233f', light: '#ffffff' } }).then(setQr));
  }, [done, parentUrl]);

  async function saveNow() {
    clearTimeout(timer.current);
    if (!inst) return false;
    setState('saving');
    const { createdAt, updatedAt, email, ...rest } = inst;
    try {
      const r = await fetch('/api/inst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update', code, key, email: inst.email, settings: { ...rest, custom: latest.current.custom, off: latest.current.off } }),
      });
      const o = await r.json();
      if (!r.ok) throw new Error(o.error || '저장하지 못했어요.');
      dirty.current = false;
      setState('saved');
      setSavedAt(new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));
      return true;
    } catch (e) {
      setState('error');
      setErr2(e.message);
      return false;
    }
  }
  const queue = () => {
    dirty.current = true;
    setDone(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, 700);
  };

  const setText = (id, k, orig, v) => {
    setCustom((c) => {
      const d = { ...(c[id] || {}) };
      if (v === orig) delete d[k];
      else d[k] = v;
      const n = { ...c, [id]: d };
      if (!Object.keys(d).length) delete n[id];
      latest.current.custom = n;
      return n;
    });
    queue();
  };
  const resetDoc = (id) => {
    if (!confirm('이 문서를 처음 글로 되돌릴까요?')) return;
    setCustom((c) => {
      const n = { ...c };
      delete n[id];
      latest.current.custom = n;
      return n;
    });
    queue();
  };
  const toggle = (d) => {
    const isOff = off.includes(d.id);
    if (!isOff && d.tag === '필수' && !confirm(`「${d.title}」은(는) 꼭 받아야 하는 서류예요. 그래도 빼시겠어요?`)) return;
    const n = isOff ? off.filter((x) => x !== d.id) : [...off, d.id];
    setOff(n);
    latest.current.off = n;
    queue();
  };

  async function confirmAll() {
    const ok = await saveNow();
    if (!ok) return;
    setDone(true);
    const at = new Date().toISOString();
    try {
      window.parent?.postMessage({ type: 'econsent-confirmed', code, off: latest.current.off, edited: Object.keys(latest.current.custom).length, at }, '*');
    } catch (e) {}
    setTimeout(() => document.getElementById('donebox')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
  }

  const docs = useMemo(() => (inst ? DOCS.filter((d) => !(d.id === 'photo' && !(inst.photoUses || []).length)) : []), [inst]);
  if (err) return <main className="wrap"><div className="card center"><h2>열 수 없어요</h2><p>{err}</p></div></main>;
  if (!inst) return <main className="wrap"><div className="card center">불러오는 중…</div></main>;

  const onCount = docs.filter((d) => !off.includes(d.id)).length;
  const editedCount = Object.keys(custom).filter((id) => docs.some((d) => d.id === id)).length;

  return (
    <main className={'wrap edpage' + (embed ? ' embed' : '')}>
      <section className="card edhead">
        <div className="sec">📄 {inst.center} 동의서 {onCount}장 — 확인하고 고치기</div>
        <p className="sub" style={{ margin: 0 }}>
          부모님 휴대폰에 보이는 글 그대로예요. <b>문서 이름을 누르면 펼쳐지고, 글을 누르면 바로 고칠 수 있어요.</b> 줄을 통째로 지우면 그 줄은 빠져요.
          부모님이 고르는 칸(동의함·동의하지 않음 등)은 바꿀 수 없어요.
        </p>
        <div className="edbar">
          <span>받는 서류 <b>{onCount}</b> / {docs.length} · 고친 문서 <b>{editedCount}</b></span>
          <span className={'savest ' + state}>{state === 'saving' ? '저장 중…' : state === 'saved' ? `✔ 자동 저장됨 ${savedAt}` : state === 'error' ? '⚠ 저장 못 함: ' + err2 : '고치면 자동 저장돼요'}</span>
          <button type="button" className="btn small ghost" onClick={() => setOpen(Object.fromEntries(docs.map((d) => [d.id, !docs.every((x) => open[x.id])])))}>
            {docs.every((x) => open[x.id]) ? '모두 접기' : '모두 펼치기'}
          </button>
        </div>
      </section>

      {docs.map((d, i) => {
        const c = custom[d.id] || {};
        const isOff = off.includes(d.id);
        const val = (k, o) => (typeof c[k] === 'string' ? c[k] : o);
        const blocks = d.blocks(inst);
        const fields = d.fields(inst);
        const isOpen = open[d.id];
        return (
          <section key={d.id} className={'card eddoc' + (isOff ? ' off' : '') + (isOpen ? ' open' : '')}>
            <div className="eddochead">
              <button type="button" className="edtitle" onClick={() => setOpen((o) => ({ ...o, [d.id]: !o[d.id] }))}>
                <span className="edno">{String(i + 1).padStart(2, '0')}</span>
                <span className="tag" style={{ background: TAG_COLOR[d.tag] }}>{d.tag}</span>
                <span className="edname">{val('title', d.title) || d.title}</span>
                {c && Object.keys(c).length ? <span className="edmark">고침</span> : null}
                <span className="edarrow">{isOpen ? '▲' : '▼'}</span>
              </button>
              <label className={'edtoggle' + (isOff ? '' : ' on')}>
                <input type="checkbox" checked={!isOff} onChange={() => toggle(d)} />
                <span>{isOff ? '안 받음' : '받음'}</span>
              </label>
            </div>
            {isOpen ? (
              <div className="edbody">
                {isOff ? <div className="warn">이 문서는 「안 받음」이라 부모님께 보이지 않아요.</div> : null}
                <div className="edlabel">문서 이름</div>
                <Edit as="h3" value={val('title', d.title)} orig={d.title} onSave={(v) => setText(d.id, 'title', d.title, v || d.title)} />
                <div className="edlabel">부모님께 드리는 설명</div>
                <Edit as="p" className="why" value={val('why', d.why)} orig={d.why} onSave={(v) => setText(d.id, 'why', d.why, v || d.why)} />
                <details className="basis">
                  <summary>📖 이 문서를 받는 이유(근거) — 법 조항이라 고칠 수 없어요</summary>
                  <ul>{d.basis.map((b) => <li key={b}>{b}</li>)}</ul>
                </details>
                <div className="edlabel">본문</div>
                <div className="blocks">
                  {blocks.map((b, bi) => {
                    const k = 'b' + bi;
                    if (b.h !== undefined) return <Edit key={bi} as="h4" value={val(k, b.h)} orig={b.h} removable onSave={(v) => setText(d.id, k, b.h, v)} />;
                    if (b.p !== undefined) return <Edit key={bi} as="p" value={val(k, b.p)} orig={b.p} removable onSave={(v) => setText(d.id, k, b.p, v)} />;
                    if (b.note !== undefined) return <Edit key={bi} className="note" value={val(k, b.note)} orig={b.note} removable onSave={(v) => setText(d.id, k, b.note, v)} />;
                    if (b.list)
                      return (
                        <ul key={bi}>
                          {b.list.map((t, j) => (
                            <li key={j}><Edit as="span" value={val(`${k}.${j}`, t)} orig={t} removable onSave={(v) => setText(d.id, `${k}.${j}`, t, v)} /></li>
                          ))}
                        </ul>
                      );
                    if (b.table)
                      return (
                        <div key={bi} className="tblwrap">
                          <table className="tbl">
                            <thead><tr>{b.table.head.map((h, j) => <th key={j}><Edit as="span" value={val(`${k}.h${j}`, h)} orig={h} onSave={(v) => setText(d.id, `${k}.h${j}`, h, v)} /></th>)}</tr></thead>
                            <tbody>
                              {b.table.rows.map((r, ri) => (
                                <tr key={ri}>{r.map((x, ci) => <td key={ci}><Edit as="span" value={val(`${k}.${ri}.${ci}`, x)} orig={x} onSave={(v) => setText(d.id, `${k}.${ri}.${ci}`, x, v)} /></td>)}</tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    return null;
                  })}
                </div>
                <div className="edlabel">우리 원 덧붙임 (선택)</div>
                <textarea
                  className="edextra"
                  rows={2}
                  placeholder="예: 우리 원은 하원 시 꼭 출입증을 보여 주셔야 해요."
                  defaultValue={c.extra || ''}
                  onBlur={(e) => setText(d.id, 'extra', '', e.target.value.trim())}
                />
                <div className="edlabel">부모님이 고르는 칸 (고정)</div>
                <div className="edfields">
                  {fields.map((f) => (
                    <div key={f.k} className="edf">
                      <div className="edfl">{f.label}{f.required ? <i className="req">*</i> : null}</div>
                      {f.options ? <div className="edfo">{f.options.map((o) => <span key={o}>{o}</span>)}</div> : <div className="edfo"><span>{f.type === 'agree' ? '동의함 · 동의하지 않음' : f.type === 'confirm' ? '☐ 확인' : f.type === 'rows' ? '여러 줄 적기' : '직접 적기'}</span></div>}
                    </div>
                  ))}
                  <div className="edf"><div className="edfl">보호자 서명</div></div>
                </div>
                {Object.keys(c).length ? <button type="button" className="btn small ghost" onClick={() => resetDoc(d.id)}>↺ 이 문서 처음 글로 되돌리기</button> : null}
              </div>
            ) : null}
          </section>
        );
      })}

      <section className="card edconfirm" id="donebox">
        {done ? (
          <>
            <div className="sec">✅ 확정했어요!</div>
            <p style={{ marginTop: 0 }}>
              이 동의서를 <b>QR로 만들어 운영안내서 「제출 서류와 동의서」 쪽에 넣겠습니다.</b> 부모님은 QR을 찍거나 아래 링크를 눌러 바로 쓰실 수 있어요.
            </p>
            <div className="qrbox">
              {qr ? <img src={qr} alt="동의서 QR" /> : <div style={{ width: 160, height: 160 }} />}
              <div style={{ flex: 1, minWidth: 220 }}>
                <div className="flabel">부모님 링크</div>
                <div className="linkline">
                  <input readOnly value={parentUrl} onFocus={(e) => e.target.select()} />
                  <button className="btn small soft" onClick={() => { navigator.clipboard?.writeText(parentUrl); setCopied(true); }}>{copied ? '복사됨 ✔' : '복사'}</button>
                </div>
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <a className="btn ghost small" href={`/c/${code}`} target="_blank" rel="noreferrer">👀 부모님 화면으로 열어 보기</a>
                  {qr ? <a className="btn ghost small" href={qr} download={`${inst.center}_전자동의서_QR.png`}>⬇ QR 그림 저장</a> : null}
                </div>
              </div>
            </div>
            <p className="tiny" style={{ marginBottom: 0 }}>나중에 글을 또 고쳐도 QR과 링크는 그대로예요. 고친 글은 부모님 화면에 바로 반영돼요.</p>
          </>
        ) : (
          <>
            <div className="sec">다 보셨나요?</div>
            <p className="sub">받는 서류 {onCount}장{editedCount ? `, 고친 문서 ${editedCount}장` : ''}으로 확정할게요. 확정하면 QR과 부모님 링크를 만들어 드려요.</p>
            <button className="btn primary big" disabled={state === 'saving'} onClick={confirmAll}>✅ 이대로 확정하기</button>
          </>
        )}
      </section>
    </main>
  );
}

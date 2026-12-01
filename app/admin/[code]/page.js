'use client';
// 원장님 관리 화면 — QR 다시 받기 · 설정 고치기 · 최근 30일 제출 목록
import { useEffect, useState } from 'react';
import SettingsForm from '../../components/SettingsForm';
import QrResult from '../../components/QrResult';

export default function Admin({ params, searchParams }) {
  const code = params.code;
  const key = searchParams?.k || '';
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('subs');
  const [saved, setSaved] = useState(false);

  const load = () =>
    fetch('/api/inst', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'admin', code, key }) })
      .then((r) => r.json())
      .then((o) => (o.error ? setErr(o.error) : setData(o)))
      .catch(() => setErr('인터넷 연결을 확인해 주세요.'));

  useEffect(() => { load(); }, []);

  async function update(settings, email) {
    const r = await fetch('/api/inst', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'update', code, key, settings, email }) });
    const o = await r.json();
    if (!r.ok) throw new Error(o.error || '저장하지 못했어요.');
    setSaved(true);
    await load();
  }

  if (err) return <main className="wrap"><div className="card center"><h2>열 수 없어요</h2><p>{err}</p></div></main>;
  if (!data) return <main className="wrap"><div className="card center">불러오는 중…</div></main>;
  const { inst, subs } = data;

  return (
    <main className="wrap wide">
      <section className="hero" style={{ padding: '24px 22px' }}>
        <span className="pill">관리 화면</span>
        <h1 style={{ fontSize: 26 }}>{inst.center} 전자 동의서</h1>
        <p>받는 메일: {inst.email} · 최근 30일 제출 {subs.length}건</p>
        <a className="btn soft small" href={`/edit/${code}?k=${key}`}>✏️ 동의서 내용 확인·고치기</a>
      </section>
      <div className="chips" style={{ marginBottom: 14 }}>
        {[['subs', '📬 제출 목록'], ['qr', '🔳 QR·링크'], ['set', '⚙️ 설정 고치기']].map(([k, t]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setSaved(false); }}>{t}</button>
        ))}
      </div>

      {tab === 'subs' && (
        <section className="card">
          <div className="sec">📬 최근 30일 제출 목록</div>
          <p className="sub">메일을 못 받으셨거나 지우셨으면 여기서 PDF를 다시 받으세요. 30일이 지나면 자동으로 지워져요.</p>
          {subs.length ? (
            <div className="tblwrap">
              <table className="subtbl">
                <thead><tr><th>제출 시각</th><th>반</th><th>아이</th><th>보호자</th><th>메일</th><th>PDF</th></tr></thead>
                <tbody>
                  {subs.map((s) => (
                    <tr key={s.id}>
                      <td>{new Date(s.at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                      <td>{s.cls || '-'}</td>
                      <td><b>{s.child}</b></td>
                      <td>{s.parent}({s.relation}) {s.phone}</td>
                      <td>{s.mailed ? '✔ 보냄' : '⚠ 실패'}</td>
                      <td>{s.pdfUrl ? <a href={s.pdfUrl} target="_blank" rel="noreferrer">열기</a> : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>아직 제출한 부모님이 없어요.</p>
          )}
        </section>
      )}

      {tab === 'qr' && <QrResult code={code} adminKey={key} center={inst.center} />}

      {tab === 'set' && (
        <>
          {saved ? <div className="okbox" style={{ marginBottom: 12 }}>저장했어요. 부모님 화면에 바로 반영돼요(최대 1분).</div> : null}
          <SettingsForm initial={inst} initialEmail={inst.email} onSave={update} saveLabel="고친 설정 저장하기" />
        </>
      )}
    </main>
  );
}

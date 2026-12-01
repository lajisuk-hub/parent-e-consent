'use client';
// 첫 화면 — 원장님이 우리 원 전자 동의서를 만드는 곳
import { useEffect, useState } from 'react';
import SettingsForm from './components/SettingsForm';
import QrResult from './components/QrResult';

const MINE = 'econsent.mine';

export default function Home() {
  const [made, setMade] = useState(null);
  const [mine, setMine] = useState([]);
  const [start, setStart] = useState(false);

  useEffect(() => {
    try { setMine(JSON.parse(localStorage.getItem(MINE) || '[]')); } catch (e) {}
  }, []);

  async function create(settings, email) {
    const r = await fetch('/api/inst', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', settings, email }) });
    const o = await r.json();
    if (!r.ok) throw new Error(o.error || '만들지 못했어요.');
    const rec = { code: o.code, key: o.key, center: settings.center, at: new Date().toISOString() };
    const next = [rec, ...mine.filter((m) => m.code !== o.code)].slice(0, 20);
    try { localStorage.setItem(MINE, JSON.stringify(next)); } catch (e) {}
    setMine(next);
    setMade(rec);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <main className="wrap wide">
      <section className="hero">
        <span className="pill">어린이집 원장님용</span>
        <h1>입소서류, 이제 휴대폰으로 받으세요</h1>
        <p>입소신청서부터 개인정보·응급처치·귀가·필요경비 동의까지 15장의 동의서를, 부모님이 QR을 찍어 한 장씩 읽고 서명합니다. 문서마다 법적 근거를 함께 보여 드려요.</p>
        <div className="steps3">
          <div><b>① 우리 원 설정</b>원 이름·받을 메일·필요경비·특별활동을 넣어요</div>
          <div><b>② QR 받기</b>운영안내서 동의서 쪽에 QR을 붙여요</div>
          <div><b>③ 메일로 도착</b>부모님 서명 PDF가 원장님 메일로 와요</div>
        </div>
      </section>

      {made ? (
        <>
          <QrResult code={made.code} adminKey={made.key} center={made.center} />
          <button className="btn ghost" onClick={() => { setMade(null); setStart(false); }}>처음 화면으로</button>
        </>
      ) : (
        <>
          {mine.length ? (
            <section className="card">
              <div className="sec">📂 이 기기에서 만든 동의서</div>
              <div className="doclist">
                {mine.map((m) => (
                  <a key={m.code} className="docrow" href={`/admin/${m.code}?k=${m.key}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <span className="t">{m.center}</span>
                    <span className="edit">관리하기 ›</span>
                  </a>
                ))}
              </div>
            </section>
          ) : null}
          {start ? (
            <SettingsForm onSave={create} saveLabel="우리 원 전자 동의서 만들기" />
          ) : (
            <section className="card center">
              <p style={{ marginTop: 0 }}>5분이면 우리 원 전용 QR이 만들어져요.</p>
              <button className="btn primary big" onClick={() => setStart(true)}>➕ 우리 원 전자 동의서 만들기</button>
              <p className="tiny">부모님 동의서 PDF는 원장님 메일로 오고, 서버에서는 30일 뒤 자동으로 지워집니다.</p>
            </section>
          )}
        </>
      )}
    </main>
  );
}

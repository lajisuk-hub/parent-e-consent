'use client';
// 우리 원 전용 QR · 부모님 링크 · 관리 링크
import { useEffect, useState } from 'react';

function copy(t, done) {
  const fall = () => {
    const ta = document.createElement('textarea');
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    done();
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(t).then(done, fall);
  else fall();
}

export default function QrResult({ code, adminKey, center }) {
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState('');
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  const parentUrl = `${origin}/c/${code}`;
  const adminUrl = `${origin}/admin/${code}?k=${adminKey}`;

  useEffect(() => {
    if (!origin) return;
    import('qrcode').then((Q) => Q.toDataURL(parentUrl, { width: 720, margin: 2, color: { dark: '#13233f', light: '#ffffff' } }).then(setQr));
  }, [origin, parentUrl]);

  const Line = ({ label, url, k }) => (
    <div>
      <div className="flabel">{label}</div>
      <div className="linkline">
        <input readOnly value={url} onFocus={(e) => e.target.select()} />
        <button className="btn small soft" onClick={() => copy(url, () => setCopied(k))}>{copied === k ? '복사됨 ✔' : '복사'}</button>
      </div>
    </div>
  );

  return (
    <section className="card">
      <div className="sec">✅ {center} 전용 QR이 만들어졌어요</div>
      <div className="qrbox">
        {qr ? <img src={qr} alt="부모님용 QR" /> : <div style={{ width: 200, height: 200 }} />}
        <div>
          <p style={{ marginTop: 0 }}>이 QR을 운영안내서 「학부모 동의서」 쪽에 넣으시면, 부모님이 휴대폰으로 찍어 바로 동의서를 쓰실 수 있어요.</p>
          {qr ? <a className="btn primary" href={qr} download={`${center}_전자동의서_QR.png`}>⬇ QR 그림 저장하기</a> : null}{' '}
          <a className="btn ghost" href={`/c/${code}`} target="_blank" rel="noreferrer">👀 부모님 화면 미리 보기</a>
        </div>
      </div>
      <div style={{ marginTop: 18 }}>
        <Line label="부모님께 보낼 링크 (카톡으로 보내도 돼요)" url={parentUrl} k="p" />
        <Line label="🔑 원장님 관리 링크 — 꼭 즐겨찾기 해 두세요 (설정 고치기·제출 목록 보기)" url={adminUrl} k="a" />
        <div className="warn">관리 링크는 원장님만 아셔야 해요. 잃어버리면 설정을 고칠 수 없으니 메모장이나 카톡 「나에게 보내기」에 저장해 두세요.</div>
      </div>
    </section>
  );
}

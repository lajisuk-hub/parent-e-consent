'use client';

// 원장님 화면 맨 위 바 (원장님 요청 2026-12-07)
// - 「🎬 사용법 영상 보기」 단추는 원장님 화면에 늘 보인다(부모님 서명 화면 /c/·인쇄 /print 제외).
// - 운영안내서 과정 사이트에서 ?from=og 로 넘어오면 「운영안내서 홈으로」 단추도 보이고,
//   처음 들어올 때 사용법 영상이 저절로 한 번 뜬다(그 창을 닫기 전까지는 다시 안 뜸).
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const KEY = 'og-from';
const SEEN = 'ec-howto-seen';
const HOME = 'https://operation-guide-2027.vercel.app/';
const VIDEO = 'https://operation-guide-2027.vercel.app/how-consent.mp4';
const POSTER = 'https://operation-guide-2027.vercel.app/how-consent.jpg';

export default function OgHomeBar() {
  const path = usePathname() || '/';
  const [og, setOg] = useState(false);
  const [vid, setVid] = useState(false);
  const hidden = path.startsWith('/c/') || path.startsWith('/print');
  useEffect(() => {
    if (hidden) return;
    try {
      const fromOg = new URLSearchParams(window.location.search).get('from') === 'og';
      if (fromOg) sessionStorage.setItem(KEY, '1');
      setOg(sessionStorage.getItem(KEY) === '1');
      if (fromOg && sessionStorage.getItem(SEEN) !== '1') {
        sessionStorage.setItem(SEEN, '1');
        setVid(true);
      }
    } catch (e) {}
  }, [path, hidden]);
  if (hidden) return null;
  return (
    <>
      <div className="oghome no-print">
        {og ? <a href={HOME}>🏠 운영안내서 홈으로</a> : <span />}
        <button type="button" className="oghow" onClick={() => setVid(true)}>🎬 사용법 영상 보기</button>
      </div>
      {vid && (
        <div className="oghow-pop no-print" onClick={(e) => e.target === e.currentTarget && setVid(false)}>
          <div className="oghow-in">
            <div className="oghow-top">
              <b>🎬 전자 동의서 만들기 사용법 (2분 30초)</b>
              <button type="button" onClick={() => setVid(false)}>✕ 닫기</button>
            </div>
            <video controls playsInline preload="metadata" poster={POSTER} src={VIDEO} controlsList="nodownload" />
            <p>영상은 맨 위 「🎬 사용법 영상 보기」로 언제든 다시 볼 수 있어요. 궁금한 점은 운영안내서 홈페이지의 카카오톡 문의로 물어봐 주세요.</p>
          </div>
        </div>
      )}
    </>
  );
}

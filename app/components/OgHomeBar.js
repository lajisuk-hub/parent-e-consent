'use client';

// 운영안내서 과정 사이트(operation-guide-2027)에서 ?from=og 로 넘어온 원장님에게만
// 맨 위에 「운영안내서 홈」 단추와 오른쪽 「🎬 사용법 영상」 단추를 보여 준다.
// 부모님 서명 화면(/c/)·인쇄 화면(/print)에는 안 나옴. (원장님 요청 2026-12-07)
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const KEY = 'og-from';
const HOME = 'https://operation-guide-2027.vercel.app/';
const VIDEO = 'https://operation-guide-2027.vercel.app/how-consent.mp4';
const POSTER = 'https://operation-guide-2027.vercel.app/how-consent.jpg';

export default function OgHomeBar() {
  const path = usePathname() || '/';
  const [on, setOn] = useState(false);
  const [vid, setVid] = useState(false);
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get('from') === 'og') sessionStorage.setItem(KEY, '1');
      setOn(sessionStorage.getItem(KEY) === '1');
    } catch (e) {}
  }, [path]);
  if (!on || path.startsWith('/c/') || path.startsWith('/print')) return null;
  return (
    <>
      <div className="oghome no-print">
        <a href={HOME}>🏠 운영안내서 홈으로</a>
        <button type="button" className="oghow" onClick={() => setVid(true)}>🎬 사용법 영상</button>
      </div>
      {vid && (
        <div className="oghow-pop no-print" onClick={(e) => e.target === e.currentTarget && setVid(false)}>
          <div className="oghow-in">
            <div className="oghow-top">
              <b>🎬 전자 동의서 만들기 사용법</b>
              <button type="button" onClick={() => setVid(false)}>✕ 닫기</button>
            </div>
            <video controls autoPlay playsInline poster={POSTER} src={VIDEO} controlsList="nodownload" />
            <p>궁금한 점은 운영안내서 홈페이지의 카카오톡 문의로 물어봐 주세요.</p>
          </div>
        </div>
      )}
    </>
  );
}

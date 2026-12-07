'use client';

// 운영안내서 과정 사이트(operation-guide-2027)에서 ?from=og 로 넘어온 원장님에게만
// 맨 위에 「운영안내서 홈」 단추를 보여 준다. 부모님 서명 화면(/c/)·인쇄 화면(/print)에는 안 나옴. (원장님 요청 2026-12-07)
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const KEY = 'og-from';
const HOME = 'https://operation-guide-2027.vercel.app/';

export default function OgHomeBar() {
  const path = usePathname() || '/';
  const [on, setOn] = useState(false);
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get('from') === 'og') sessionStorage.setItem(KEY, '1');
      setOn(sessionStorage.getItem(KEY) === '1');
    } catch (e) {}
  }, [path]);
  if (!on || path.startsWith('/c/') || path.startsWith('/print')) return null;
  return (
    <div className="oghome no-print">
      <a href={HOME}>🏠 운영안내서 홈으로</a>
    </div>
  );
}

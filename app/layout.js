import './globals.css';
import OgHomeBar from './components/OgHomeBar.js';

export const metadata = {
  title: '입소서류 전자 동의서',
  description: '어린이집 입소서류를 휴대폰으로 한 장씩 읽고 서명해 원장님께 바로 전달하는 전자 동의서',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#1d4e89' };

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      </head>
      <body>
        <OgHomeBar />
        {children}
      </body>
    </html>
  );
}

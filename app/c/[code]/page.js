import Flow from './Flow';

export const metadata = {
  title: '입소서류 전자 동의서 📝',
  description: '휴대폰으로 한 장씩 읽고 서명하는 어린이집 입소서류 동의서',
};

export default function Page({ params }) {
  return <Flow code={params.code} />;
}

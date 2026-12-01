// 우리 원 전용 QR 그림(PNG) — 운영안내서 인터뷰·책 만들기에서 바로 가져다 씀
import QRCode from 'qrcode';
import { validCode } from '../../lib/store';

export const runtime = 'nodejs';

export async function GET(req) {
  const u = new URL(req.url);
  const code = u.searchParams.get('c') || '';
  if (!validCode(code)) return new Response('bad code', { status: 400 });
  const buf = await QRCode.toBuffer(`${u.origin}/c/${code}`, { width: 720, margin: 2, color: { dark: '#13233f', light: '#ffffff' } });
  return new Response(buf, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
}

// 하루 한 번(vercel.json crons) 30일 지난 제출 기록·PDF를 지운다 — 개인정보 최소 보관
import { cleanupOld } from '../../lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'no' }, { status: 401 });
  }
  const n = await cleanupOld(30);
  return Response.json({ ok: true, deleted: n });
}

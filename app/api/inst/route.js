// 기관(어린이집) 설정 — 만들기·불러오기·고치기·제출 목록
import { makeCode, validCode, readInst, writeInst, instExists, okEmail, publicInst, listSubs, LOCAL } from '../../lib/store';
import { cleanSettings } from '../../lib/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 부모 화면용 (원장 메일·관리 열쇠는 빼고)
export async function GET(req) {
  const code = new URL(req.url).searchParams.get('c') || '';
  const rec = await readInst(code);
  if (!rec) return Response.json({ error: '어린이집 정보를 찾지 못했어요. QR을 다시 찍어 주세요.' }, { status: 404 });
  return Response.json({ inst: publicInst(rec), local: LOCAL });
}

export async function POST(req) {
  try {
    const b = await req.json();

    if (b.action === 'create') {
      const s = cleanSettings(b.settings);
      if (!s.center) return Response.json({ error: '어린이집 이름을 넣어 주세요.' }, { status: 400 });
      if (!okEmail(b.email)) return Response.json({ error: '받을 메일은 gmail.com 또는 naver.com 주소로 넣어 주세요.' }, { status: 400 });
      let code = '';
      for (let i = 0; i < 6; i += 1) {
        const c = makeCode();
        if (!(await instExists(c))) { code = c; break; }
      }
      if (!code) code = makeCode(8);
      const editKey = makeCode(12);
      const now = new Date().toISOString();
      await writeInst(code, { ...s, email: String(b.email).trim(), editKey, createdAt: now, updatedAt: now });
      return Response.json({ ok: true, code, key: editKey });
    }

    if (!validCode(b.code)) return Response.json({ error: '주소가 올바르지 않아요.' }, { status: 400 });
    const rec = await readInst(b.code);
    if (!rec) return Response.json({ error: '어린이집 정보를 찾지 못했어요.' }, { status: 404 });
    if (!b.key || b.key !== rec.editKey) return Response.json({ error: '관리 링크가 맞지 않아요. 처음 받은 관리 링크로 들어와 주세요.' }, { status: 403 });

    if (b.action === 'admin') {
      const subs = await listSubs(b.code).catch(() => []);
      const { editKey, ...rest } = rec;
      return Response.json({ inst: rest, subs });
    }

    if (b.action === 'update') {
      const s = cleanSettings(b.settings);
      if (!s.center) return Response.json({ error: '어린이집 이름을 넣어 주세요.' }, { status: 400 });
      if (!okEmail(b.email)) return Response.json({ error: '받을 메일은 gmail.com 또는 naver.com 주소로 넣어 주세요.' }, { status: 400 });
      await writeInst(b.code, { ...rec, ...s, email: String(b.email).trim(), updatedAt: new Date().toISOString() });
      return Response.json({ ok: true });
    }

    return Response.json({ error: '알 수 없는 요청이에요.' }, { status: 400 });
  } catch (e) {
    return Response.json({ error: String(e?.message || e) }, { status: 500 });
  }
}

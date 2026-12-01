// 부모님 제출 → 원장님 메일(PDF 첨부) + 제출 기록 남기기
// 받는 주소는 브라우저가 아니라 보관함에 저장된 원장님 메일을 쓴다 — 아무 주소로나 보내지 못하게.
import { validCode, readInst, writeSub, makeCode, LOCAL } from '../../lib/store';

export const runtime = 'nodejs';
export const maxDuration = 60;

const s = (v, n = 60) => String(v ?? '').slice(0, n).trim();
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function brevo({ to, subject, html, text, attachment }) {
  const KEY = process.env.BREVO_API_KEY;
  const FROM = process.env.FROM_EMAIL;
  if (!KEY || !FROM) return { ok: false, why: 'no-config' };
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': KEY, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: process.env.FROM_NAME || '입소서류 전자 동의서', email: FROM },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
      attachment,
    }),
  });
  if (r.status >= 200 && r.status < 300) return { ok: true };
  const why = (await r.text()).slice(0, 300);
  console.error('Brevo 오류', why);
  return { ok: false, why };
}

export async function POST(req) {
  try {
    const b = await req.json();
    if (!validCode(b.code)) return Response.json({ error: '주소가 올바르지 않아요.' }, { status: 400 });
    const inst = await readInst(b.code);
    if (!inst) return Response.json({ error: '어린이집 정보를 찾지 못했어요.' }, { status: 404 });

    // PDF 가져오기: 보관함에 올린 주소(실제) 또는 내 컴퓨터 시험용 base64
    let pdf64 = '';
    let pdfUrl = '';
    if (b.pdfUrl) {
      let u;
      try { u = new URL(b.pdfUrl); } catch (e) { u = null; }
      if (!u || !u.hostname.endsWith('.public.blob.vercel-storage.com') || !u.pathname.startsWith(`/sub/${b.code}/`)) {
        return Response.json({ error: '동의서 파일 주소가 올바르지 않아요.' }, { status: 400 });
      }
      const r = await fetch(u.toString(), { cache: 'no-store' });
      if (!r.ok) return Response.json({ error: '동의서 파일을 읽지 못했어요. 다시 제출해 주세요.' }, { status: 502 });
      pdf64 = Buffer.from(await r.arrayBuffer()).toString('base64');
      pdfUrl = u.toString();
    } else if (LOCAL && b.pdfBase64) {
      pdf64 = String(b.pdfBase64);
    } else {
      return Response.json({ error: '동의서 파일이 없어요.' }, { status: 400 });
    }

    const child = s(b.child, 30);
    const parent = s(b.parent, 30);
    const relation = s(b.relation, 10);
    const cls = s(b.cls, 30);
    const docs = (Array.isArray(b.summary) ? b.summary : []).slice(0, 30).map((d) => ({ no: s(d.no, 4), title: s(d.title, 60), result: s(d.result, 300) }));
    const at = new Date().toISOString();
    const when = new Date(at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
    const id = `${at.replace(/[-:.TZ]/g, '').slice(0, 14)}-${makeCode(5)}`;
    const fileName = `${inst.year || 2027}_입소동의서_${cls ? cls + '_' : ''}${child}.pdf`;

    const table = docs
      .map((d) => `<tr><td style="padding:6px 10px;border:1px solid #dde3ea;white-space:nowrap">${esc(d.no)}. ${esc(d.title)}</td><td style="padding:6px 10px;border:1px solid #dde3ea">${esc(d.result)}</td></tr>`)
      .join('');
    const html = `<div style="font-family:'Malgun Gothic',sans-serif;color:#1f2937;line-height:1.6">
      <p>${esc(inst.center)} 원장님, 안녕하세요.</p>
      <p><b>${esc(cls ? cls + ' ' : '')}${esc(child)}</b> 보호자 <b>${esc(parent)}</b>${relation ? `(${esc(relation)})` : ''}님이 ${esc(inst.year || 2027)} 입소서류 전자 동의서를 제출하셨습니다.</p>
      <p style="margin:4px 0">· 연락처: ${esc(s(b.phone, 20))}<br/>· 제출 시각: ${esc(when)}<br/>· 문서 수: ${docs.length}장 (서명 포함 PDF 첨부)</p>
      <table style="border-collapse:collapse;font-size:13px;margin-top:10px">${table}</table>
      <p style="color:#6b7280;font-size:12px;margin-top:16px">※ 제출 기록과 PDF는 개인정보 보호를 위해 30일 뒤 자동으로 지워집니다. 첨부 파일을 원에서 보관해 주세요.</p>
    </div>`;
    const text = `${inst.center} 원장님, ${cls} ${child} 보호자 ${parent}님이 입소서류 전자 동의서를 제출하셨습니다. (${when}) 서명 포함 PDF를 첨부했습니다.\n\n` + docs.map((d) => `${d.no}. ${d.title}: ${d.result}`).join('\n');

    const attachment = [{ content: pdf64, name: fileName }];
    const mail = await brevo({ to: inst.email, subject: `[${inst.year || 2027} 입소동의서] ${cls ? cls + ' ' : ''}${child} (보호자 ${parent})`, html, text, attachment });

    // 부모님이 원하면 본인 메일로도 사본
    let copied = false;
    const pe = s(b.parentEmail, 80);
    if (pe && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(pe)) {
      const c = await brevo({
        to: pe,
        subject: `[${inst.center}] ${child} 입소서류 전자 동의서 사본`,
        html: `<div style="font-family:'Malgun Gothic',sans-serif;line-height:1.6"><p>${esc(parent)}님, ${esc(inst.center)} 입소서류 전자 동의서를 제출해 주셔서 감사합니다.</p><p>제출하신 동의서(서명 포함) PDF를 첨부해 드립니다. (${esc(when)})</p></div>`,
        text: `${inst.center} 입소서류 전자 동의서 사본을 첨부해 드립니다.`,
        attachment,
      });
      copied = c.ok;
    }

    await writeSub(b.code, id, { id, at, child, cls, parent, relation, phone: s(b.phone, 20), docs, pdfUrl, fileName, mailed: mail.ok, copied });
    return Response.json({ ok: true, mailed: mail.ok, copied, noMail: mail.why === 'no-config' });
  } catch (e) {
    return Response.json({ error: String(e?.message || e) }, { status: 500 });
  }
}

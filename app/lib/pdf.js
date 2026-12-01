// 동의서 PDF — 맨 앞 「제출 확인서」 1쪽 + 문서 한 장당 A4 한 쪽.
// 화면 밖에 A4 크기(794px)로 그려 html2canvas로 찍는다. 내용이 길면 그 쪽만 살짝 줄여 한 쪽에 맞춘다.
import { visibleFields as fieldsOf, answerText } from './docs';
const blocksOf = (doc, inst) => doc.blocks(inst);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = (s) => esc(s).replace(/\n/g, '<br/>');

export const koDateTime = (iso) =>
  new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

const FONT = "'Pretendard','Malgun Gothic','Apple SD Gothic Neo',sans-serif";
const C = { ink: '#13233f', line: '#cfd8e3', soft: '#f3f6fa', accent: '#1d4e89', mute: '#64748b' };

function page(inner, { center, no, total }) {
  return `<div style="width:794px;min-height:1123px;background:#fff;padding:56px 62px 70px;box-sizing:border-box;font-family:${FONT};color:${C.ink};position:relative;font-size:14px;line-height:1.65">
    <div style="display:flex;justify-content:space-between;font-size:12px;color:${C.mute};border-bottom:1px solid ${C.line};padding-bottom:8px;margin-bottom:22px">
      <span>${esc(center)} · 입소서류 전자 동의서</span><span>${no} / ${total}</span>
    </div>
    ${inner}
  </div>`;
}

function blockHtml(b) {
  if (b.h) return `<div style="font-weight:700;margin:14px 0 6px">${esc(b.h)}</div>`;
  if (b.p) return `<p style="margin:0 0 10px">${nl(b.p)}</p>`;
  if (b.note) return `<div style="background:${C.soft};border-left:3px solid ${C.accent};padding:8px 12px;margin:8px 0;font-size:13px">${nl(b.note)}</div>`;
  if (b.list) return `<ul style="margin:6px 0 10px;padding-left:20px">${b.list.map((t) => `<li style="margin:2px 0">${nl(t)}</li>`).join('')}</ul>`;
  if (b.table)
    return `<table style="width:100%;border-collapse:collapse;font-size:12.5px;margin:6px 0 12px">
      <tr>${b.table.head.map((h) => `<th style="background:${C.soft};border:1px solid ${C.line};padding:6px 8px;text-align:left">${esc(h)}</th>`).join('')}</tr>
      ${b.table.rows.map((r) => `<tr>${r.map((c) => `<td style="border:1px solid ${C.line};padding:6px 8px;vertical-align:top">${nl(c)}</td>`).join('')}</tr>`).join('')}
    </table>`;
  return '';
}

function signRow(name, sign, at) {
  return `<div style="margin-top:22px;border-top:1px solid ${C.line};padding-top:14px;display:flex;justify-content:space-between;align-items:center">
    <div style="font-size:13px;color:${C.mute}">작성일시 ${esc(koDateTime(at))}</div>
    <div style="display:flex;align-items:center;gap:10px;font-size:15px">
      <span>보호자</span><b style="font-size:17px;min-width:70px;text-align:center">${esc(name)}</b>
      <span style="position:relative;display:inline-block;width:170px;height:64px;border-bottom:1px solid #94a3b8">
        ${sign ? `<span style="position:absolute;inset:-4px 0 0 0;background:url(${sign}) center/contain no-repeat"></span>` : ''}
      </span><span>(서명)</span>
    </div>
  </div>`;
}

export function docPageHtml({ inst, base, doc, v, sign, at, no, total }) {
  const fields = fieldsOf(doc, inst, v)
    .map(
      (f) => `<tr><th style="width:42%;background:${C.soft};border:1px solid ${C.line};padding:7px 10px;text-align:left;font-weight:600">${esc(f.label)}</th>
      <td style="border:1px solid ${C.line};padding:7px 10px;font-weight:700;color:${f.type === 'agree' && v[f.k] === 'no' ? '#b91c1c' : C.ink}">${nl(answerText(f, v[f.k]))}</td></tr>`
    )
    .join('');
  const inner = `
    <div style="font-size:12px;color:${C.accent};font-weight:700;letter-spacing:.05em">문서 ${no - 1} · ${esc(doc.tag)}</div>
    <div style="font-size:24px;font-weight:800;margin:4px 0 8px">${esc(doc.title)}</div>
    <div style="font-size:12px;color:${C.mute};margin-bottom:14px">근거: ${doc.basis.map(esc).join(' · ')}</div>
    <div style="font-size:13px;margin-bottom:12px">대상 영유아: <b>${esc(base.child)}</b> (${esc(base.birth)}${base.cls ? ', ' + esc(base.cls) : ''})</div>
    ${blocksOf(doc, inst).map(blockHtml).join('')}
    <div style="font-weight:700;margin:16px 0 6px">보호자 선택 내용</div>
    <table style="width:100%;border-collapse:collapse;font-size:13px">${fields}</table>
    ${signRow(base.parent, sign, at)}
    <div style="margin-top:26px;font-size:16px;font-weight:700">${esc(inst.center)} 원장 귀하</div>`;
  return page(inner, { center: inst.center, no, total });
}

export function coverPageHtml({ inst, base, docs, ans, signs, at, id, total, summary }) {
  const info = [
    ['영유아', `${base.child} (${base.gender || ''}${base.birth ? ', ' + base.birth : ''})`],
    ['반', base.cls || '-'],
    ['주소', base.addr || '-'],
    ['보호자', `${base.parent} (${base.relation}) · ${base.phone}`],
    ['비상연락처', [base.em1, base.em2].filter((e) => e && e.name).map((e) => `${e.name}(${e.rel}) ${e.tel}`).join(' / ') || '-'],
  ];
  const rows = docs
    .map((d, i) => `<tr><td style="border:1px solid ${C.line};padding:6px 8px;white-space:nowrap">${i + 1}. ${esc(d.title)}</td><td style="border:1px solid ${C.line};padding:6px 8px">${esc(summary[i])}</td><td style="border:1px solid ${C.line};padding:4px;width:80px;height:34px;background:url(${signs[d.id] || ''}) center/contain no-repeat"></td></tr>`)
    .join('');
  const inner = `
    <div style="text-align:center;margin:10px 0 18px">
      <div style="font-size:14px;color:${C.accent};font-weight:700">${esc(inst.center)}</div>
      <div style="font-size:30px;font-weight:800;letter-spacing:.04em;margin-top:4px">${esc(inst.year || 2027)} 입소서류 전자 동의서</div>
      <div style="font-size:15px;color:${C.mute};margin-top:4px">제출 확인서</div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13.5px;margin-bottom:16px">
      ${info.map(([k, v]) => `<tr><th style="width:110px;background:${C.soft};border:1px solid ${C.line};padding:7px 10px;text-align:left">${k}</th><td style="border:1px solid ${C.line};padding:7px 10px">${esc(v)}</td></tr>`).join('')}
    </table>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px">
      <tr><th style="background:${C.soft};border:1px solid ${C.line};padding:6px 8px;text-align:left">문서</th><th style="background:${C.soft};border:1px solid ${C.line};padding:6px 8px;text-align:left">선택 내용</th><th style="background:${C.soft};border:1px solid ${C.line};padding:6px 8px">서명</th></tr>
      ${rows}
    </table>
    <div style="margin-top:16px;font-size:12px;color:${C.mute};line-height:1.7">
      · 제출 일시: ${esc(koDateTime(at))} · 문서 ${docs.length}장 · 고유번호 ${esc(id)}<br/>
      · 이 문서는 보호자가 휴대폰으로 직접 읽고 선택·서명하여 제출한 전자문서입니다. 전자문서는 전자문서라는 이유만으로 효력이 부인되지 않으며(「전자문서 및 전자거래 기본법」 제4조), 전자서명은 전자적 형태라는 이유만으로 효력이 부인되지 않습니다(「전자서명법」 제3조).<br/>
      · 동의는 언제든 어린이집에 요청하여 철회하거나 바꿀 수 있습니다(필수 항목은 보육에 꼭 필요하여 철회 시 이용이 어려울 수 있습니다).
    </div>
    <div style="margin-top:22px;text-align:right;font-size:15px">위와 같이 동의서를 제출합니다.&nbsp;&nbsp; 보호자 <b>${esc(base.parent)}</b></div>
    <div style="margin-top:18px;font-size:17px;font-weight:700">${esc(inst.center)} 원장 귀하</div>`;
  return page(inner, { center: inst.center, no: 1, total });
}

export async function makeConsentPdf({ inst, base, docs, ans, signs, at, id, summary, onProgress }) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const total = docs.length + 1;
  const pages = [coverPageHtml({ inst, base, docs, ans, signs, at, id, total, summary })].concat(
    docs.map((doc, i) => docPageHtml({ inst, base, doc, v: ans[doc.id] || {}, sign: signs[doc.id], at, no: i + 2, total }))
  );
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;z-index:-1';
  document.body.appendChild(host);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    for (let i = 0; i < pages.length; i += 1) {
      onProgress && onProgress(i + 1, pages.length);
      host.innerHTML = pages[i];
      const el = host.firstElementChild;
      const canvas = await html2canvas(el, { scale: 1.6, backgroundColor: '#ffffff', logging: false, windowWidth: 1280 });
      if (i > 0) pdf.addPage();
      // A4 비율(1:1.414)보다 길면 높이에 맞춰 줄인다
      const ratio = canvas.height / canvas.width;
      const A4 = 297 / 210;
      const w = ratio > A4 ? 297 / ratio : 210;
      const h = ratio > A4 ? 297 : 210 * ratio;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.8), 'JPEG', (210 - w) / 2, 0, w, h);
    }
    pdf.setProperties({ title: `${inst.year || 2027} 입소서류 전자 동의서 ${base.child}`, keywords: id });
    return pdf.output('blob');
  } finally {
    host.remove();
  }
}

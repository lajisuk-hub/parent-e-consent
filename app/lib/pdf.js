// 동의서 PDF — 맨 앞 「제출 확인서」 1쪽 + 문서 한 장당 A4 한 쪽.
// 화면 밖에 A4 크기(794×1123px)로 그려 html2canvas로 찍는다. 내용이 길면 그 쪽만 살짝 줄여 한 쪽에 맞춘다.
import { visibleFields as fieldsOf, answerText } from './docs';
const blocksOf = (doc, inst) => doc.blocks(inst);
// 인쇄용 빈 양식(운영안내서 책 맨 뒤에 붙이는 종이 동의서, 2026-12-02) — 켜면 답·서명·날짜 없이 빈 칸으로 그린다
let BLANK = false;
const fieldsFor = (doc, inst, v) => (BLANK ? doc.fields(inst) : fieldsOf(doc, inst, v));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = (s) => esc(s).replace(/\n/g, '<br/>');
const two = (n) => String(n).padStart(2, '0');

export const koDateTime = (iso) =>
  new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

const FONT = "'Pretendard','Malgun Gothic','Apple SD Gothic Neo',sans-serif";
// 세련된 문서 색: 깊은 남색 + 은은한 금색 + 따뜻한 미색
const C = {
  ink: '#1b2536', navy: '#0f2747', gold: '#b08d57', goldSoft: '#efe6d6', paper: '#faf8f4', line: '#e7e2d8',
  soft: '#f5f2ec', mute: '#7a8193', body: '#3b4456', ok: '#1f7a55', okBg: '#e8f4ee', no: '#b4302a', noBg: '#fbecea',
};
const TAGC = { 필수: ['#9a3412', '#fdeee4'], 선택: ['#1d4e89', '#e8eff8'], 확인: ['#0f6b62', '#e3f3f1'], 해당자: ['#6d3fc0', '#efe8fb'], 조사: ['#8a5a00', '#f8efdc'] };

const secTitle = (t) =>
  `<div style="display:flex;align-items:center;gap:8px;font-weight:800;color:${C.navy};margin:14px 0 7px;font-size:14px"><span style="width:4px;height:14px;background:${C.gold};border-radius:2px"></span>${esc(t)}</div>`;

function page(inner, { center, no, total, id, year }) {
  return `<div style="width:794px;height:1123px;background:#fff;box-sizing:border-box;font-family:${FONT};color:${C.ink};position:relative;font-size:13.5px;line-height:1.7;display:flex;flex-direction:column;overflow:hidden">
    <div style="height:6px;background:linear-gradient(90deg,${C.navy} 0%,${C.navy} 78%,${C.gold} 78%,${C.gold} 100%)"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;padding:20px 60px 0;font-size:11px;letter-spacing:.1em;color:${C.mute}">
      <span><b style="color:${C.navy};letter-spacing:.02em;font-size:12px">${esc(center)}</b>&nbsp;&nbsp;·&nbsp;&nbsp;${esc(year || 2027)} 입소서류 ${BLANK ? '' : '전자 '}동의서</span>
      <span>${two(no)} <span style="color:#c5c9d3">/ ${two(total)}</span></span>
    </div>
    <div style="flex:1;display:flex;flex-direction:column;padding:22px 60px 0">${inner}</div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin:0 60px;padding:12px 0 22px;border-top:1px solid ${C.line};font-size:10.5px;color:#a1a6b3">
      <span>${BLANK ? '읽어 보시고 빈 칸을 채워 서명한 뒤 어린이집에 내 주세요' : '보호자가 휴대폰으로 직접 읽고 전자서명한 문서입니다'}</span><span>${BLANK ? '' : '문서번호 ' + esc(id || '')}</span>
    </div>
  </div>`;
}

function blockHtml(b) {
  if (b.h) return secTitle(b.h);
  if (b.p) return `<p style="margin:0 0 10px;color:${C.body}">${nl(b.p)}</p>`;
  if (b.note) return `<div style="background:${C.paper};border:1px solid ${C.line};border-radius:10px;padding:10px 14px;margin:8px 0 10px;font-size:12.5px;color:#4a5263">${nl(b.note)}</div>`;
  if (b.list)
    return `<ul style="margin:4px 0 10px;padding:0;list-style:none">${b.list
      .map((t) => `<li style="margin:3px 0;padding-left:16px;position:relative;color:${C.body}"><span style="position:absolute;left:2px;top:9px;width:5px;height:5px;border-radius:50%;background:${C.gold}"></span>${nl(t)}</li>`)
      .join('')}</ul>`;
  if (b.table)
    return `<table style="width:100%;border-collapse:separate;border-spacing:0;font-size:12px;margin:6px 0 12px;border:1px solid ${C.line};border-radius:10px;overflow:hidden">
      <tr>${b.table.head.map((h) => `<th style="background:${C.navy};color:#fff;padding:7px 10px;text-align:left;font-weight:700">${esc(h)}</th>`).join('')}</tr>
      ${b.table.rows.map((r, ri) => `<tr>${r.map((c) => `<td style="background:${ri % 2 ? C.paper : '#fff'};border-top:1px solid ${C.line};padding:7px 10px;vertical-align:top">${nl(c)}</td>`).join('')}</tr>`).join('')}
    </table>`;
  return '';
}

// 답 모양: 동의함·확인함은 초록 배지, 동의하지 않음은 빨간 배지, 나머지는 굵은 글자
function answerHtml(f, val) {
  const t = answerText(f, val);
  const pill = (fg, bg, mark) => `<span style="display:inline-block;background:${bg};color:${fg};border-radius:999px;padding:2px 12px;font-weight:800;font-size:12.5px">${mark} ${esc(t)}</span>`;
  if ((f.type === 'agree' && val === 'yes') || (f.type === 'confirm' && val)) return pill(C.ok, C.okBg, '✓');
  if (f.type === 'agree' && val === 'no') return pill(C.no, C.noBg, '✕');
  return `<b style="color:${C.ink}">${nl(t)}</b>`;
}

function signCard({ name, sign, at, center }) {
  return `<div style="margin-top:auto;padding-top:18px">
    <div style="display:flex;align-items:stretch;border:1px solid ${C.line};border-radius:14px;overflow:hidden;background:${C.paper}">
      <div style="flex:1;padding:16px 20px;display:flex;flex-direction:column;justify-content:center">
        <div style="font-size:10.5px;letter-spacing:.18em;color:${C.gold};font-weight:800">SIGNED</div>
        <div style="font-size:13px;color:#4a5263;margin-top:2px">위 내용을 읽고 이해하였으며 이와 같이 작성합니다.</div>
        <div style="font-size:12px;color:${C.mute}">작성일시 ${esc(koDateTime(at))}</div>
      </div>
      <div style="width:300px;background:#fff;border-left:1px solid ${C.line};padding:12px 20px 20px;display:flex;align-items:center;gap:14px">
        <div style="font-size:11.5px;color:${C.mute};line-height:1.35">보호자<br/><b style="font-size:17px;color:${C.ink}">${esc(name)}</b></div>
        <div style="flex:1;height:66px;border-bottom:1.5px solid ${C.navy};position:relative">
          ${sign ? `<div style="position:absolute;left:0;right:0;top:0;bottom:2px;background:url(${sign}) center/contain no-repeat"></div>` : ''}
          <span style="position:absolute;right:0;bottom:-17px;font-size:10px;color:${C.mute}">(서명)</span>
        </div>
      </div>
    </div>
    <div style="text-align:right;margin-top:16px;font-size:16px;font-weight:800;color:${C.navy}">${esc(center)} 원장 귀하</div>
  </div>`;
}

export function docPageHtml({ inst, base, doc, v, sign, at, no, total, id }) {
  const [tc, tb] = TAGC[doc.tag] || [C.navy, C.soft];
  const line = (i) => (i ? `border-top:1px solid ${C.line};` : '');
  const fields = fieldsOf(doc, inst, v)
    .map((f, i) => `<tr><td style="width:46%;padding:9px 16px;color:#4a5263;${line(i)}">${esc(f.label)}</td><td style="padding:9px 16px;${line(i)}">${answerHtml(f, v[f.k])}</td></tr>`)
    .join('');
  const inner = `
    <div style="display:flex;align-items:center;gap:16px">
      <div style="flex:none;width:54px;height:54px;border-radius:14px;background:${C.navy};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1">
        <span style="font-size:9px;letter-spacing:.14em;color:${C.goldSoft}">NO.</span><span style="font-size:21px;font-weight:800;margin-top:4px">${two(no - 1)}</span>
      </div>
      <div style="flex:1">
        <span style="display:inline-block;background:${tb};color:${tc};font-size:11px;font-weight:800;border-radius:999px;padding:0 10px">${esc(doc.tag)}</span>
        <div style="font-size:25px;font-weight:800;color:${C.navy};letter-spacing:-.01em;line-height:1.3;margin-top:3px">${esc(doc.title)}</div>
      </div>
    </div>
    <div style="display:flex;gap:12px;margin:16px 0 12px;font-size:11.5px;line-height:1.6;color:${C.mute};background:${C.soft};border-radius:10px;padding:9px 14px">
      <b style="flex:none;color:${C.gold}">법적 근거</b><span>${doc.basis.map(esc).join(' · ')}</span>
    </div>
    <div style="display:flex;gap:22px;font-size:12.5px;margin-bottom:12px;padding-bottom:12px;border-bottom:1px dashed ${C.line}">
      <span><span style="color:${C.mute}">대상 영유아</span>&nbsp; <b>${esc(base.child)}</b></span>
      <span><span style="color:${C.mute}">생년월일</span>&nbsp; ${esc(base.birth || '-')}</span>
      ${base.cls ? `<span><span style="color:${C.mute}">반</span>&nbsp; ${esc(base.cls)}</span>` : ''}
    </div>
    ${blocksOf(doc, inst).map(blockHtml).join('')}
    ${secTitle('보호자 선택 내용')}
    <table style="width:100%;border-collapse:separate;border-spacing:0;font-size:13px;border:1px solid ${C.line};border-radius:12px;overflow:hidden;background:#fff">${fields}</table>
    ${signCard({ name: base.parent, sign, at, center: inst.center })}`;
  return page(inner, { center: inst.center, no, total, id, year: inst.year });
}

export function coverPageHtml({ inst, base, docs, ans, signs, at, id, total, summary }) {
  const em = [base.em1, base.em2].filter((e) => e && e.name).map((e) => `${e.name}(${e.rel}) ${e.tel}`).join('  /  ') || '-';
  const cell = (k, v, sub, wide) => `<div style="${wide ? 'grid-column:1 / span 2;' : ''}background:#fff;border:1px solid ${C.line};border-radius:10px;padding:8px 14px">
      <div style="font-size:10.5px;letter-spacing:.08em;color:${C.gold};font-weight:800">${k}</div>
      <div style="font-size:14px;font-weight:700;color:${C.ink};line-height:1.45">${esc(v)}${sub ? ` <span style="font-weight:500;color:${C.mute};font-size:12px">${esc(sub)}</span>` : ''}</div></div>`;
  const line = (i) => (i ? `border-top:1px solid ${C.line};` : '');
  const rows = docs
    .map((d, i) => `<tr>
      <td style="padding:6px 0 6px 14px;width:24px;color:${C.gold};font-weight:800;${line(i)}">${two(i + 1)}</td>
      <td style="padding:6px 8px;font-weight:700;color:${C.navy};width:210px;line-height:1.4;${line(i)}">${esc(d.title)}</td>
      <td style="padding:6px 8px;color:#4a5263;font-size:11px;line-height:1.5;${line(i)}">${esc(summary[i])}</td>
      <td style="padding:3px 12px 3px 4px;width:72px;${line(i)}"><div style="height:28px;background:url(${signs[d.id] || ''}) center/contain no-repeat"></div></td></tr>`)
    .join('');
  const inner = `
    <div style="position:relative;background:${C.navy};color:#fff;border-radius:18px;padding:26px 30px 24px;overflow:hidden">
      <div style="position:absolute;right:-50px;top:-50px;width:190px;height:190px;border-radius:50%;border:1px solid rgba(176,141,87,.5)"></div>
      <div style="position:absolute;right:-16px;top:-16px;width:122px;height:122px;border-radius:50%;border:1px solid rgba(176,141,87,.32)"></div>
      <div style="font-size:11px;letter-spacing:.26em;color:${C.goldSoft}">CERTIFICATE OF CONSENT</div>
      <div style="font-size:30px;font-weight:800;margin-top:8px;letter-spacing:-.01em">${esc(inst.year || 2027)} 입소서류 전자 동의서</div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:10px">
        <div style="font-size:14px;color:#d6dceb">${esc(inst.center)} · 제출 확인서</div>
        <div style="border:1.5px solid ${C.gold};color:${C.goldSoft};border-radius:999px;padding:3px 14px;font-size:12px;font-weight:800;letter-spacing:.04em">✓ 전자서명 ${docs.length}건 완료</div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0;background:${C.paper};border-radius:14px;padding:10px">
      ${cell('영유아', base.child, `${base.gender || ''}${base.birth ? ' · ' + base.birth : ''}`)}
      ${cell('반', base.cls || '-', '')}
      ${cell('보호자', `${base.parent} (${base.relation})`, base.phone || '')}
      ${cell('주소', base.addr || '-', '')}
      ${cell('비상연락처', em, '', true)}
    </div>
    <table style="width:100%;border-collapse:separate;border-spacing:0;font-size:12px;border:1px solid ${C.line};border-radius:12px;overflow:hidden">${rows}</table>
    <div style="margin-top:12px;font-size:10.5px;color:${C.mute};line-height:1.65">
      제출 일시 ${esc(koDateTime(at))} · 문서 ${docs.length}장. 전자문서는 전자문서라는 이유만으로 효력이 부인되지 않으며(「전자문서 및 전자거래 기본법」 제4조), 전자서명은 전자적 형태라는 이유만으로 효력이 부인되지 않습니다(「전자서명법」 제3조). 동의는 언제든 어린이집에 요청해 철회하거나 바꿀 수 있습니다(필수 항목은 철회 시 이용이 어려울 수 있습니다).
    </div>
    <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;padding:14px 0 16px">
      <div style="font-size:13px;color:#4a5263">위와 같이 동의서를 제출합니다.<br/><span style="font-size:14px">보호자 <b style="color:${C.ink};font-size:17px">${esc(base.parent)}</b></span></div>
      <div style="font-size:17px;font-weight:800;color:${C.navy}">${esc(inst.center)} 원장 귀하</div>
    </div>`;
  return page(inner, { center: inst.center, no: 1, total, id, year: inst.year });
}

// ───────── 원본 양식 모양의 문서 쪽 (원장님이 주신 신학기서류 양식을 따름) ─────────
const BOX = (on) =>
  `<span style="display:inline-block;width:13px;height:13px;border:1.4px solid ${on ? C.navy : '#8b93a3'};border-radius:2px;background:${on ? C.navy : '#fff'};color:#fff;font-size:10px;line-height:12px;text-align:center;vertical-align:-2px;margin-right:4px;font-weight:900">${on ? '✓' : ''}</span>`;
const opt = (label, on) => `<span style="display:inline-block;margin:1px 14px 1px 0;white-space:nowrap;${on ? `font-weight:800;color:${C.ink}` : 'color:#6b7280'}">${BOX(on)}${esc(label)}</span>`;
const TH0 = `background:${C.soft};border:1px solid #c9ccd3;padding:7px 10px;text-align:center;font-weight:700;color:${C.navy};vertical-align:middle`;
const TD0 = `border:1px solid #c9ccd3;padding:7px 10px;vertical-align:middle`;
const TH = TH0, TD = TD0;
const fdate = (iso) => {
  if (BLANK || !iso) return '20&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;년&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;일';
  const d = new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
};

function formTitle(doc, no) {
  const t = doc.title.replace(/\s/g, '');
  const spaced = t.length <= 7 ? t.split('').join(' ') : doc.title;
  const [tc, tb] = TAGC[doc.tag] || [C.navy, C.soft];
  return `<div style="text-align:center;margin:4px 0 4px">
      <div style="font-size:11px;color:${C.mute};letter-spacing:.08em">문서 ${two(no)} · <span style="color:${tc};background:${tb};border-radius:999px;padding:0 8px;font-weight:800">${esc(doc.tag)}</span></div>
      <div style="font-size:${t.length <= 7 ? 28 : 24}px;font-weight:800;color:${C.navy};letter-spacing:${t.length <= 7 ? '.18em' : '-.01em'};margin-top:6px">${esc(spaced)}</div>
    </div>
    <div style="border-top:2px solid ${C.navy};border-bottom:1px solid ${C.navy};height:3px;margin:10px 0 14px"></div>`;
}

function basisBox(doc) {
  return `<div style="border:1px solid ${C.line};background:${C.paper};border-radius:8px;padding:8px 12px;margin:12px 0 10px;font-size:11px;line-height:1.6;color:#4a5263">
    <b style="color:${C.gold}">[관련 근거]</b> ${doc.basis.map((b) => esc(b)).join('&nbsp; · &nbsp;')}</div>`;
}

function formSign({ base, sign, at, inst, who = '보호자(동의자)', lead = '' }) {
  return `<div style="margin-top:auto;padding-top:14px">
    ${lead ? `<div style="text-align:center;font-size:14px;margin-bottom:8px">${esc(lead)}</div>` : ''}
    <div style="text-align:center;font-size:14px;letter-spacing:.06em">${fdate(at)}</div>
    <div style="display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:10px;font-size:14px">
      <span style="color:#4a5263">${esc(who)}</span><b style="font-size:16px;min-width:64px;text-align:center">${esc(base.parent)}</b>
      <span style="position:relative;display:inline-block;width:150px;height:56px;border-bottom:1px solid #8b93a3">
        ${sign ? `<span style="position:absolute;left:0;right:0;top:0;bottom:2px;background:url(${sign}) center/contain no-repeat"></span>` : ''}
      </span><span style="color:#4a5263">(서명)</span>
    </div>
    <div style="margin-top:14px;font-size:16px;font-weight:800;color:${C.navy}">${esc(inst.center)} 원장 귀하</div>
  </div>`;
}

function formBlock(b) {
  if (b.h) return `<div style="font-weight:800;color:${C.navy};margin:12px 0 5px;font-size:13.5px">${esc(b.h)}</div>`;
  if (b.p) return `<p style="margin:0 0 9px;color:${C.body}">${nl(b.p)}</p>`;
  if (b.note) return `<div style="margin:6px 0 9px;font-size:12px;color:#4a5263">※ ${nl(b.note)}</div>`;
  if (b.list) return `<div style="margin:4px 0 9px">${b.list.map((t) => `<div style="padding-left:14px;text-indent:-14px;margin:2px 0;color:${C.body}">○ ${nl(t)}</div>`).join('')}</div>`;
  if (b.table)
    return `<table style="width:100%;border-collapse:collapse;font-size:11.5px;margin:6px 0 10px">
      <tr>${b.table.head.map((h) => `<th style="${TH}">${esc(h)}</th>`).join('')}</tr>
      ${b.table.rows.map((r) => `<tr>${r.map((c) => `<td style="${TD}">${nl(c)}</td>`).join('')}</tr>`).join('')}</table>`;
  return '';
}

// 보호자가 고른 답을 원본처럼 □ 칸으로
function formAnswer(f, val) {
  if (BLANK && f.type === 'rows')
    return `<table style="width:100%;border-collapse:collapse;font-size:11.5px"><tr>${f.cols.map((c) => `<th style="${TH};padding:4px 6px">${esc(c.label)}</th>`).join('')}</tr>${Array.from({ length: Math.min(f.max || 3, 3) }, () => `<tr>${f.cols.map(() => `<td style="${TD};padding:4px 6px;height:22px"></td>`).join('')}</tr>`).join('')}</table>`;
  if (BLANK && f.type === 'time') return '<span style="display:inline-block;min-height:22px">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;시&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;분</span>';
  if (BLANK && (f.type === 'text' || f.type === 'area')) return `<div style="min-height:${f.type === 'area' ? 44 : 22}px"></div>`;
  if (f.type === 'agree') return opt('동의함', val === 'yes') + opt('동의하지 않음', val === 'no');
  if (f.type === 'confirm') return opt('확인함', !!val);
  if (f.type === 'radio') return (f.options || []).map((o) => opt(o, val === o)).join('');
  if (f.type === 'checks') return (f.options || []).map((o) => opt(o, Array.isArray(val) && val.includes(o))).join('');
  if (f.type === 'rows') {
    const rows = (Array.isArray(val) ? val : []).filter((r) => Object.values(r || {}).some((x) => String(x || '').trim()));
    if (!rows.length) return '<span style="color:#9aa1ad">해당 없음</span>';
    return `<table style="width:100%;border-collapse:collapse;font-size:11.5px"><tr>${f.cols.map((c) => `<th style="${TH};padding:4px 6px">${esc(c.label)}</th>`).join('')}</tr>${rows
      .map((r) => `<tr>${f.cols.map((c) => `<td style="${TD};padding:4px 6px">${esc(r[c.k] || '')}</td>`).join('')}</tr>`)
      .join('')}</table>`;
  }
  return `<b>${nl(String(val || '').trim() || '-')}</b>`;
}

const childRow = (base) => `<table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:12px"><tr>
    <th style="${TH};width:13%">영유아명</th><td style="${TD}"><b>${esc(base.child)}</b> ${BLANK ? '' : `(${esc(base.gender || '')})`}</td>
    <th style="${TH};width:13%">생년월일</th><td style="${TD}">${esc(base.birth || '')}</td>
    <th style="${TH};width:9%">반</th><td style="${TD}">${esc(base.cls || '')}</td></tr></table>`;

function genericForm({ inst, base, doc, v }) {
  const fields = fieldsFor(doc, inst, v)
    .map((f) => `<tr><th style="${TH};text-align:left;width:34%;font-weight:600;color:#33405a">${esc(f.label)}</th><td style="${TD};line-height:1.9">${formAnswer(f, v[f.k])}</td></tr>`)
    .join('');
  return `${childRow(base)}
    ${blocksOf(doc, inst).map(formBlock).join('')}
    <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-top:6px">${fields}</table>`;
}

// 1. 입소신청서 — 원본 양식 표 그대로
function admissionForm({ inst, base, v }) {
  const em = [base.em1, base.em2].map((e) => e || {});
  const fam = Array.isArray(v.family) ? v.family : [];
  const famOpt = ['부', '모', '형제·자매', '조부', '조모', '기타'].map((o) => opt(o, fam.includes(o))).join('');
  const hs = ['건강 양호', '허약', '선천성 질병', '알레르기', '기타'].map((o) => opt(o, v.health === o)).join('');
  const when = ['만0세부터', '만1세부터', '만2세부터', '만3세부터', '만4세부터'].map((o) => opt(o, v.beforeWhen === o)).join('');
  const types = ['국공립', '사회복지법인', '법인·단체등', '민간', '직장', '가정', '협동', '유치원', '기타'].map((o) => opt(o, v.beforeType === o)).join('');
  const vert = (t) => `<th rowspan="ROWS" style="${TH};width:44px;line-height:1.35">${t.split('').join('<br/>')}</th>`;
  return `<p style="text-align:center;font-size:14px;margin:4px 0 14px">아래의 영유아가 귀 어린이집에 입소하고자 신청합니다.</p>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px">
      <tr>${vert('신청인보호자').replace('ROWS', '3')}<th style="${TH};width:14%">이름</th><td style="${TD}"><b>${esc(base.parent)}</b></td><th style="${TH};width:14%">관계</th><td style="${TD}">${esc(base.relation)}</td></tr>
      <tr><th style="${TH}">연락처(휴대폰)</th><td style="${TD}">${esc(base.phone)}</td><th style="${TH}">집</th><td style="${TD}"></td></tr>
      <tr><th style="${TH}">주소</th><td colspan="3" style="${TD}">${esc(base.addr)}</td></tr>
      <tr><th colspan="2" style="${TH}">입소영유아의<br/>가족현황</th><td colspan="3" style="${TD};line-height:1.9">${famOpt} ( ${esc(v.familyCount || '   ')} )</td></tr>
      <tr><th colspan="2" rowspan="2" style="${TH}">비상연락</th>${em
        .map((e, i) => `${i ? '</tr><tr>' : ''}<td colspan="3" style="${TD}">이름 <b>${esc(e.name || '')}</b>&nbsp;&nbsp;&nbsp; 관계 ${esc(e.rel || '')}&nbsp;&nbsp;&nbsp; 전화번호 ${esc(e.tel || '')}</td>`)
        .join('')}</tr>
      <tr>${vert('대상영유아').replace('ROWS', '6')}<th style="${TH}">이름</th><td style="${TD}"><b>${esc(base.child)}</b></td><th style="${TH}">성별</th><td style="${TD}">${opt('남', base.gender === '남')}${opt('여', base.gender === '여')}</td></tr>
      <tr><th style="${TH}">생년월일</th><td colspan="3" style="${TD}">${esc(base.birth)}${base.cls ? `&nbsp;&nbsp;·&nbsp;&nbsp;희망 반: ${esc(base.cls)}` : ''}</td></tr>
      <tr><th style="${TH}">건강상태</th><td colspan="3" style="${TD};line-height:1.9">${hs}</td></tr>
      <tr><th style="${TH}">추가설명</th><td colspan="3" style="${TD}">${nl(v.healthNote || '')}</td></tr>
      <tr><th style="${TH}">특이사항</th><td colspan="3" style="${TD}">${nl(v.special || '')}</td></tr>
      <tr><th style="${TH}">타 어린이집<br/>이용경력</th><td colspan="3" style="${TD};line-height:1.9">${opt('없음', v.before === '없음')}${opt('있음', v.before === '있음')}<br/><span style="color:${C.mute};font-size:11.5px">이용시기</span> ${when}<br/><span style="color:${C.mute};font-size:11.5px">어린이집 유형</span> ${types}</td></tr>
    </table>
    <p style="font-size:11.5px;color:#4a5263;margin:10px 0 0">정보통신 관련 법령과 개인정보 보호법에 따라 본인 동의 없이 추가 작성이나 외부 유출 및 영유아 지원 정책 외 용도로 사용하지 않는 조건으로 정보 이용에 동의합니다.</p>`;
}

// 2. 생활기록부(영아) — 1쪽: 보호자 작성란 / 2쪽: 어린이집 기록란(빈 칸)
function recordFormA({ inst, base, v }) {
  const ill = (Array.isArray(v.illRows) ? v.illRows : []).filter((r) => r && (r.name || r.when));
  return `<div style="font-weight:800;color:${C.navy};margin:2px 0 6px">1. 인적사항</div>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px">
      <tr><th style="${TH};width:16%">어린이집명</th><td colspan="3" style="${TD}">${esc(inst.center)}</td></tr>
      <tr><th style="${TH}">이름</th><td style="${TD}">(한글) <b>${esc(base.child)}</b>&nbsp;&nbsp; (한자) ${esc(v.hanja || '')}</td><th style="${TH};width:13%">성별</th><td style="${TD}">${opt('남', base.gender === '남')}${opt('여', base.gender === '여')}</td></tr>
      <tr><th style="${TH}">생년월일</th><td style="${TD}">${esc(base.birth)}</td><th style="${TH}">입·퇴소일</th><td style="${TD}">입소 ${esc(v.enter || '')}<br/>퇴소</td></tr>
      <tr><th style="${TH}">주소</th><td style="${TD}">${esc(base.addr)}</td><th style="${TH}">혈액형</th><td style="${TD}">${esc(v.blood || '')}</td></tr>
      <tr><th rowspan="3" style="${TH}">보호자</th><td colspan="3" style="${TD}"><span style="color:${C.mute}">부</span>&nbsp; ${esc(v.father || '')}</td></tr>
      <tr><td colspan="3" style="${TD}"><span style="color:${C.mute}">모</span>&nbsp; ${esc(v.mother || '')}</td></tr>
      <tr><td colspan="3" style="${TD}"><span style="color:${C.mute}">기타</span>&nbsp; ${esc(v.guard || '')}</td></tr>
    </table>
    <div style="font-weight:800;color:${C.navy};margin:14px 0 6px">4. 영유아 표준예방접종</div>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px"><tr><th style="${TH};width:16%">접종 현황</th><td style="${TD};line-height:1.9">${opt('나이에 맞는 접종을 모두 마침', v.vaccine === '나이에 맞는 접종을 모두 마쳤어요')}${opt('아직 맞지 않은 접종 있음', v.vaccine === '아직 맞지 않은 접종이 있어요')}${v.vaccineNote ? `<br/>${esc(v.vaccineNote)}` : ''}</td></tr>
      <tr><th style="${TH}">세부 내역</th><td style="${TD};font-size:11.5px;color:#4a5263">예방접종도우미(nip.kdca.go.kr) 예방접종증명서를 받아 어린이집에서 접종차수·일자·기관을 옮겨 적습니다(BCG·HepB·DTaP·IPV·Hib·MMR·Var·JEV·Flu·HepA·PCV 등).</td></tr></table>
    <div style="font-weight:800;color:${C.navy};margin:14px 0 6px">6. 병력기록</div>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px"><tr><th style="${TH};width:30%">병명</th><th style="${TH}">질병발생 연월일 및 질병의 정도 (입소 전)</th></tr>
      ${BLANK ? Array.from({ length: 3 }, () => `<tr><td style="${TD};height:24px"></td><td style="${TD}"></td></tr>`).join('') : ill.length ? ill.map((r) => `<tr><td style="${TD}">${esc(r.name || '')}</td><td style="${TD}">${esc(r.when || '')}</td></tr>`).join('') : `<tr><td colspan="2" style="${TD};color:#9aa1ad;text-align:center">${v.ill === '없음' ? '없음' : ''}</td></tr>`}
    </table>
    <p style="font-size:11.5px;color:${C.mute};margin:10px 0 0">※ 2. 기본생활습관 및 발달상황, 3. 출결상황, 5. 건강진단, 7. 신체발달상황은 다음 쪽 「어린이집 기록란」에 선생님이 기록합니다.</p>`;
}

function recordFormB() {
  const TH = TH0 + ';padding:3px 6px', TD = TD0 + ';padding:3px 6px';
  const empty = (n) => Array.from({ length: n }, () => `<td style="${TD};height:17px"></td>`).join('');
  const rowsOf = (labels, n) => labels.map((l) => `<tr><th style="${TH};font-weight:600">${l}</th>${empty(n)}</tr>`).join('');
  return `<div style="text-align:center;font-size:12px;color:${C.mute};margin-bottom:8px">— 어린이집 기록란 (선생님 작성) —</div>
    <div style="font-weight:800;color:${C.navy};margin:2px 0 6px">2. 기본생활습관 및 발달상황</div>
    <table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th style="${TH};width:22%">영역 / 연령</th><th style="${TH}">0세</th><th style="${TH}">1세</th><th style="${TH}">2세</th></tr>
      ${rowsOf(['기본생활 · 수면', '기본생활 · 배변', '기본생활 · 식사', '발달 · 신체운동', '발달 · 사회관계', '발달 · 의사소통', '발달 · 자연탐구', '발달 · 예술경험'], 3)}</table>
    <div style="font-weight:800;color:${C.navy};margin:8px 0 4px">3. 출결상황</div>
    <table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th style="${TH};width:22%">구분 / 연령</th><th style="${TH}">0세</th><th style="${TH}">1세</th><th style="${TH}">2세</th></tr>${rowsOf(['보육일수', '결석일수', '의견'], 3)}</table>
    <div style="font-weight:800;color:${C.navy};margin:8px 0 4px">5. 건강진단</div>
    <table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th style="${TH};width:12%">연령</th><th style="${TH}">실시여부</th><th style="${TH}">실시일자</th><th style="${TH}">실시기관</th><th style="${TH};width:38%">비고</th></tr>
      ${['0세', '1세', '2세'].map((a) => `<tr><th style="${TH};font-weight:600">${a}</th>${empty(3)}<td style="${TD};font-size:10.5px;line-height:1.6;color:#4a5263">${BOX(false)}영유아건강검진(차수:&nbsp;&nbsp;&nbsp;차) ${BOX(false)}검진 외<br/>${BOX(false)}미실시(사유:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;, 고지 횟수·일자:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)</td></tr>`).join('')}</table>
    <div style="font-weight:800;color:${C.navy};margin:8px 0 4px">7. 신체발달상황</div>
    <table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th style="${TH};width:16%">측정시기</th>${empty(8)}</tr>${rowsOf(['신장(㎝)', '몸무게(㎏)', '측정자'], 8)}</table>
    <p style="font-size:11px;color:${C.mute};margin:8px 0 0">비고: 18개월 미만의 영아는 2개월마다, 그 이상의 영아는 6개월마다 측정·기록한다.</p>
    <div style="margin-top:auto;text-align:right;font-size:13px;padding-top:12px">기록관리자 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (서명)</div>`;
}

const LEAD = {
  admission: '',
  extended: '위와 같이 연장보육 이용을 신청합니다.',
  food: '위 사항에 해당하는 경우 외부음식 제공에 대해서 동의합니다.',
  photo: '위와 같이 영유아의 개인정보 이용 및 초상권 활용 동의서를 제출합니다.',
};
const WHO = { admission: '신청자', extended: '신청인', record: '보호자' };

// 문서 하나 → A4 쪽 html 배열(생활기록부는 2쪽)
export function docPages({ inst, base, doc, v, sign, at, no, startPage, total, id }) {
  const head = formTitle(doc, no);
  const meta = { center: inst.center, total, id, year: inst.year };
  if (doc.id === 'record') {
    return [
      page(`${head}${recordFormA({ inst, base, v })}${basisBox(doc)}${formSign({ base, sign, at, inst, who: WHO.record, lead: '위 인적사항·예방접종·병력을 사실대로 작성합니다.' })}`, { ...meta, no: startPage }),
      page(`${formTitle({ ...doc, title: '영유아 생활기록부 (어린이집 기록란)' }, no)}${recordFormB()}`, { ...meta, no: startPage + 1 }),
    ];
  }
  const body = doc.id === 'admission' ? admissionForm({ inst, base, v }) : genericForm({ inst, base, doc, v });
  return [page(`${head}${body}${basisBox(doc)}${formSign({ base, sign, at, inst, who: WHO[doc.id] || '보호자(동의자)', lead: LEAD[doc.id] || '' })}`, { ...meta, no: startPage })];
}
export const pagesOf = (doc) => (doc.id === 'record' ? 2 : 1);

export async function makeConsentPdf({ inst, base, docs, ans, signs, at, id, summary, onProgress }) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const total = 1 + docs.reduce((n, d) => n + pagesOf(d), 0);
  const pages = [coverPageHtml({ inst, base, docs, ans, signs, at, id, total, summary })];
  let p = 2;
  docs.forEach((doc, i) => {
    pages.push(...docPages({ inst, base, doc, v: ans[doc.id] || {}, sign: signs[doc.id], at, no: i + 1, startPage: p, total, id }));
    p += pagesOf(doc);
  });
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
      // 내용이 A4 한 쪽보다 길면 높이 고정을 풀어 전부 찍고, 아래에서 한 쪽에 맞춰 줄인다
      const inner = el.children[2];
      if (el.scrollHeight > el.clientHeight + 1 || (inner && inner.scrollHeight > inner.clientHeight + 1)) el.style.height = 'auto';
      const canvas = await html2canvas(el, { scale: 1.6, backgroundColor: '#ffffff', logging: false, windowWidth: 1280 });
      if (i > 0) pdf.addPage();
      const ratio = canvas.height / canvas.width;
      const A4 = 297 / 210;
      const w = ratio > A4 ? 297 / ratio : 210;
      const h = ratio > A4 ? 297 : 210 * ratio;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.82), 'JPEG', (210 - w) / 2, 0, w, h);
    }
    pdf.setProperties({ title: `${inst.year || 2027} 입소서류 전자 동의서 ${base.child}`, keywords: id });
    return pdf.output('blob');
  } finally {
    host.remove();
  }
}

// 인쇄용 빈 양식 쪽들(html 배열) — 원장님이 고친 글·뺀 문서가 그대로 반영된 docs를 받는다
export function blankFormPages({ inst, docs }) {
  BLANK = true;
  try {
    const total = docs.reduce((n, d) => n + pagesOf(d), 0);
    const base = { child: '', gender: '', birth: '', cls: '', parent: '', relation: '', phone: '', addr: '', em1: {}, em2: {} };
    const pages = [];
    let p = 1;
    docs.forEach((doc, i) => {
      pages.push(...docPages({ inst, base, doc, v: {}, sign: '', at: '', no: i + 1, startPage: p, total, id: '' }));
      p += pagesOf(doc);
    });
    return pages;
  } finally {
    BLANK = false;
  }
}

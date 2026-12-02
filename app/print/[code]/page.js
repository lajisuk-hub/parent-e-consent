'use client';
// 인쇄용 빈 동의서 양식 — 운영안내서 책 맨 뒤 「부록」으로 붙인다 (2026-12-02)
// /print/<코드>      : 원장님이 확인·고친 글과 뺀 문서가 그대로 반영된 양식
// /print/new?s=<설정> : 전자 동의서를 만들지 않은 원(인터뷰 답으로 만든 설정, base64url JSON)
// 다 그리면 document.title 이 'READY' 가 된다(책 만들기 프로그램이 이걸 보고 PDF로 찍음).
import { useEffect, useState } from 'react';
import { activeDocs } from '../../lib/docs';
import { cleanSettings } from '../../lib/settings';
import { blankFormPages } from '../../lib/pdf';

function fromB64(s) {
  const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/ /g, '+'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function dividerHtml(inst, docs) {
  const rows = docs
    .map((d, i) => `<div style="display:flex;gap:12px;padding:7px 0;border-bottom:1px solid #e7e2d8;font-size:14px"><b style="color:#b08d57;width:26px">${String(i + 1).padStart(2, '0')}</b><span style="color:#0f2747;font-weight:700">${esc(d.title)}</span><span style="margin-left:auto;color:#7a8193;font-size:12px">${esc(d.tag)}</span></div>`)
    .join('');
  return `<div style="width:794px;height:1123px;box-sizing:border-box;background:#fff;font-family:'Pretendard','Malgun Gothic',sans-serif;padding:90px 80px;display:flex;flex-direction:column">
    <div style="font-size:13px;letter-spacing:.3em;color:#b08d57;font-weight:800">APPENDIX</div>
    <div style="font-size:40px;font-weight:800;color:#0f2747;margin-top:10px">부록 · 입소서류 동의서 양식</div>
    <div style="font-size:16px;color:#3b4456;margin-top:14px;line-height:1.8">${esc(inst.center)}에 내 주실 서류 ${docs.length}가지예요.<br/>읽어 보시고 빈 칸을 채워 서명한 뒤 어린이집에 내 주세요.${inst.__hasQr ? '<br/>휴대폰으로 내실 분은 4장의 QR을 찍으면 같은 서류를 한 번에 쓸 수 있어요.' : ''}</div>
    <div style="height:3px;border-top:2px solid #0f2747;border-bottom:1px solid #0f2747;margin:30px 0 14px"></div>
    ${rows}
    <div style="margin-top:auto;font-size:12px;color:#7a8193">한 장씩 떼어 쓰시거나 복사해서 쓰셔도 돼요.</div>
  </div>`;
}

export default function PrintPage({ params }) {
  const [html, setHtml] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        let inst;
        if (params.code === 'new') {
          const s = new URLSearchParams(location.search).get('s');
          inst = cleanSettings(s ? fromB64(s) : {});
        } else {
          const r = await fetch('/api/inst?c=' + encodeURIComponent(params.code), { cache: 'no-store' });
          const j = await r.json();
          if (!r.ok) throw new Error(j.error || '어린이집 정보를 찾지 못했어요.');
          inst = { ...j.inst, __hasQr: true };
        }
        const docs = activeDocs(inst);
        setHtml([dividerHtml(inst, docs), ...blankFormPages({ inst, docs })].map((p) => `<div class="pg"><div class="fit">${p}</div></div>`).join(''));
      } catch (e) {
        setErr(e.message);
        document.title = 'ERROR';
      }
    })();
  }, [params.code]);

  // 한 쪽보다 긴 양식은 그 쪽만 줄여 A4 한 장에 맞춘다
  useEffect(() => {
    if (!html) return;
    (async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      document.querySelectorAll('.pg').forEach((pg) => {
        const fit = pg.querySelector('.fit');
        const el = fit.firstElementChild;
        const inner = el.children[2];
        if (el.scrollHeight > 1124 || (inner && inner.scrollHeight > inner.clientHeight + 1)) {
          el.style.height = 'auto';
          const h = el.scrollHeight;
          const k = Math.min(1, 1122 / h);
          fit.style.transform = `scale(${k})`;
          fit.style.width = `${794}px`;
          fit.style.marginLeft = `${(794 - 794 * k) / 2}px`;
        }
      });
      document.title = 'READY';
    })();
  }, [html]);

  if (err) return <p style={{ padding: 30 }}>{err}</p>;
  return (
    <>
      <style>{`@page{size:A4;margin:0} html,body{margin:0;background:#fff} .pg{width:794px;height:1122px;overflow:hidden;page-break-after:always;break-after:page;position:relative} .pg:last-child{page-break-after:auto;break-after:auto} .fit{transform-origin:top left} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}`}</style>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

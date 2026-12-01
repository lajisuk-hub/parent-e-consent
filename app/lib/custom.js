// 원장님이 고친 글(inst.custom)을 문서에 입힌다 — 화면·전체 확인·PDF·메일 모두 같은 글을 쓴다.
// custom = { [문서id]: { title, why, extra, b0, 'b2.1'(목록 줄), 'b3.h0'(표 머리), 'b3.1.2'(표 칸) } }
// 본문 문단·목록 줄을 비우면 그 줄을 뺀다. 제목·안내글은 비우면 원래 글로 돌아간다.

const has = (c, k) => typeof c?.[k] === 'string';

export function patchBlocks(blocks, c) {
  if (!c) return blocks;
  const out = [];
  blocks.forEach((b, i) => {
    const k = 'b' + i;
    const pick = (key, d) => (has(c, key) ? c[key] : d);
    if (b.h !== undefined || b.p !== undefined || b.note !== undefined) {
      const t = b.h !== undefined ? 'h' : b.p !== undefined ? 'p' : 'note';
      const v = pick(k, b[t]);
      if (String(v).trim()) out.push({ ...b, [t]: v });
      return;
    }
    if (b.list) {
      const list = b.list.map((x, j) => pick(`${k}.${j}`, x)).filter((x) => String(x).trim());
      if (list.length) out.push({ ...b, list });
      return;
    }
    if (b.table) {
      out.push({
        ...b,
        table: {
          ...b.table,
          head: b.table.head.map((h, j) => pick(`${k}.h${j}`, h)),
          rows: b.table.rows.map((r, ri) => r.map((x, ci) => pick(`${k}.${ri}.${ci}`, x))),
        },
      });
      return;
    }
    out.push(b);
  });
  if (has(c, 'extra') && c.extra.trim()) out.push({ note: c.extra.trim() });
  return out;
}

export function applyCustom(doc, custom) {
  const c = custom?.[doc.id];
  if (!c || !Object.keys(c).length) return doc;
  const keep = (k, d) => (has(c, k) && c[k].trim() ? c[k].trim() : d);
  return { ...doc, title: keep('title', doc.title), why: keep('why', doc.why), blocks: (inst) => patchBlocks(doc.blocks(inst), c), edited: true };
}

const KEY_RE = /^(title|why|extra|b\d{1,2}(\.(h?\d{1,2})(\.\d{1,2})?)?)$/;
export function cleanCustom(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, c] of Object.entries(raw).slice(0, 30)) {
    if (!/^[a-z]{2,20}$/.test(id) || !c || typeof c !== 'object') continue;
    const o = {};
    for (const [k, v] of Object.entries(c).slice(0, 150)) if (KEY_RE.test(k) && typeof v === 'string') o[k] = v.slice(0, 1500);
    if (Object.keys(o).length) out[id] = o;
  }
  return out;
}

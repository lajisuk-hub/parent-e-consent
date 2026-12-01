// 보관함(Vercel Blob) 도우미 — 서버에서만 쓴다.
// 기관 설정: inst/<코드>.json  (원장 메일·editKey 포함 — 부모 화면엔 빼고 내보낸다)
// 제출 기록: sub/<코드>/<시각>-<번호>.json (+ PDF는 sub/<코드>/…pdf, 30일 뒤 자동 삭제)
// ⚠ list()는 고급 작업 한도를 깎으니 원장 관리 화면·하루 한 번 정리에서만 쓴다.
import { put, head, list, del } from '@vercel/blob';
import fs from 'node:fs/promises';
import path from 'node:path';

// 내 컴퓨터 시험용: 보관함 토큰이 없으면 .data 폴더에 저장한다 (실제 보관함은 건드리지 않음)
export const LOCAL = !process.env.BLOB_READ_WRITE_TOKEN;
const DATA = path.join(process.cwd(), '.data');
async function lread(p) { try { return JSON.parse(await fs.readFile(path.join(DATA, p), 'utf8')); } catch (e) { return null; } }
async function lwrite(p, v) { const f = path.join(DATA, p); await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, JSON.stringify(v, null, 2), 'utf8'); }

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
let blobOrigin = '';

export function makeCode(len = 6) {
  let out = '';
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  for (let i = 0; i < len; i += 1) out += ALPHABET[buf[i] % ALPHABET.length];
  return out;
}

export const validCode = (c) => typeof c === 'string' && /^[a-z0-9]{4,12}$/.test(c);
const instPath = (code) => `inst/${code}.json`;

async function readJson(url) {
  try {
    const res = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
}


export async function readInst(code) {
  if (!validCode(code)) return null;
  if (LOCAL) return lread(instPath(code));
  const ip = instPath(code);
  if (blobOrigin) {
    const r = await readJson(`${blobOrigin}/${ip}`);
    if (r) return r;
  }
  let info;
  try {
    info = await head(ip);
  } catch (e) {
    return null;
  }
  blobOrigin = new URL(info.url).origin;
  return readJson(info.url);
}

export async function instExists(code) {
  if (LOCAL) return Boolean(await lread(instPath(code)));
  try {
    await head(instPath(code));
    return true;
  } catch (e) {
    return false;
  }
}

export async function writeInst(code, rec) {
  if (LOCAL) return lwrite(instPath(code), rec);
  const r = await put(instPath(code), JSON.stringify(rec), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
  blobOrigin = new URL(r.url).origin;
}

export async function writeSub(code, id, meta) {
  if (LOCAL) return lwrite(`sub/${code}/${id}.json`, meta);
  const r = await put(`sub/${code}/${id}.json`, JSON.stringify(meta), {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'application/json',
  });
  return r.url;
}

// 이 기관의 최근 제출 목록 (원장 관리 화면에서만)
export async function listSubs(code) {
  if (LOCAL) {
    let names = [];
    try { names = await fs.readdir(path.join(DATA, 'sub', code)); } catch (e) {}
    const ms = await Promise.all(names.filter((n) => n.endsWith('.json')).map((n) => lread(`sub/${code}/${n}`)));
    return ms.filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix: `sub/${code}/`, cursor, limit: 1000 });
    for (const b of r.blobs) if (b.pathname.endsWith('.json')) out.push(b);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  const metas = await Promise.all(out.map((b) => readJson(b.url)));
  return metas.filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

// 30일 지난 제출 기록·PDF 지우기 (하루 한 번)
export async function cleanupOld(days = 30) {
  if (LOCAL) return 0;
  const cut = Date.now() - days * 86400000;
  let cursor;
  let n = 0;
  do {
    const r = await list({ prefix: 'sub/', cursor, limit: 1000 });
    const old = r.blobs.filter((b) => new Date(b.uploadedAt).getTime() < cut).map((b) => b.url);
    if (old.length) {
      await del(old);
      n += old.length;
    }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return n;
}

// 받을 메일은 구글·네이버만 (한메일 등은 공유 발송 서버를 막아 도착이 잘 안 됨)
// 받을 메일: 한메일·다음·카카오 메일은 도착이 잘 안 돼서(이전 앱 경험) 받지 않는다
export const EMAIL_MSG = '메일 주소를 확인해 주세요. 한메일(hanmail.net·daum.net)은 메일이 잘 안 들어와서 쓸 수 없어요. 네이버·구글 메일을 권해요.';
export function okEmail(email) {
  const e = String(email || '').trim();
  return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e) && !/@(hanmail\.net|daum\.net|kakao\.com)$/i.test(e);
}

// 부모 화면에 내보낼 때 원장 메일·editKey는 뺀다
export function publicInst(rec) {
  if (!rec) return null;
  const { email, editKey, ...rest } = rec;
  return rest;
}

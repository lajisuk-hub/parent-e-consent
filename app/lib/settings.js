// 기관 설정의 기본값과 정리(서버·화면 공용)
import { cleanCustom } from './custom';
import { PHOTO_IDS } from './docs';

export const DEFAULT_SETTINGS = {
  center: '',
  director: '',
  phone: '',
  year: 2027,
  classes: '',
  open: '07:30',
  close: '19:30',
  basicStart: '09:00',
  basicEnd: '16:00',
  hospital: '',
  vehicle: false,
  special: [
    { name: '', cls: '', content: '', times: '', day: '', time: '', cost: '' },
  ],
  fees: [
    { item: '입학금', amount: '', note: '최초 1회, 피복류 및 가방' },
    { item: '행사비', amount: '', note: '생일잔치·물놀이·명절·부모참여수업 등' },
    { item: '현장학습비', amount: '', note: '초청·외부 체험학습 참여비, 차량비 등' },
    { item: '특별활동비', amount: '', note: '참여하는 특별활동만' },
  ],
  photoUses: ['kids', 'supervision', 'contest', 'material', 'sns'],
  off: [],
};

const str = (v, n = 200) => String(v ?? '').slice(0, n).trim();
const time = (v, d) => (/^\d{2}:\d{2}$/.test(String(v || '')) ? v : d);

export function cleanSettings(raw = {}) {
  const d = DEFAULT_SETTINGS;
  const rows = (arr, keys, max) =>
    (Array.isArray(arr) ? arr : [])
      .slice(0, max)
      .map((r) => Object.fromEntries(keys.map((k) => [k, str(r?.[k], 120)])))
      .filter((r) => keys.some((k) => r[k]));
  const out = {
    center: str(raw.center, 60),
    director: str(raw.director, 30),
    phone: str(raw.phone, 30),
    year: Number(raw.year) >= 2026 && Number(raw.year) <= 2035 ? Number(raw.year) : d.year,
    classes: str(raw.classes, 300),
    open: time(raw.open, d.open),
    close: time(raw.close, d.close),
    basicStart: time(raw.basicStart, d.basicStart),
    basicEnd: time(raw.basicEnd, d.basicEnd),
    hospital: str(raw.hospital, 80),
    vehicle: Boolean(raw.vehicle),
    special: rows(raw.special, ['name', 'cls', 'content', 'times', 'day', 'time', 'cost'], 10),
    fees: rows(raw.fees, ['item', 'amount', 'note'], 12),
    photoUses: (Array.isArray(raw.photoUses) ? raw.photoUses : []).filter((x) => PHOTO_IDS.includes(x)),
    off: (Array.isArray(raw.off) ? raw.off : []).map((x) => str(x, 30)).slice(0, 30),
  };
  // 고친 글은 보낸 때만 바꾼다(설정만 고칠 땐 예전 고친 글을 그대로 둔다)
  if (raw.custom !== undefined) out.custom = cleanCustom(raw.custom);
  return out;
}

export const classList = (s) =>
  String(s || '')
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

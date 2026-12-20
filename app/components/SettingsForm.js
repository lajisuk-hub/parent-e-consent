'use client';
// 원장님 「우리 원 설정」 — 처음 만들 때와 고칠 때 같이 쓴다
import { useState } from 'react';
import { DEFAULT_SETTINGS } from '../lib/settings';
import { DOCS, PHOTO_USES, TAG_COLOR } from '../lib/docs';

function RowsEditor({ cols, rows, onChange, addLabel }) {
  const list = rows.length ? rows : [{}];
  const set = (j, k, v) => onChange(list.map((r, n) => (n === j ? { ...r, [k]: v } : r)));
  return (
    <div className="tblwrap">
      <table className="tbledit">
        <tbody>
          {list.map((r, j) => (
            <tr key={j}>
              {cols.map((c) => (
                <td key={c.k} style={{ width: c.w }}>
                  <input placeholder={c.label} value={r[c.k] || ''} onChange={(e) => set(j, c.k, e.target.value)} />
                </td>
              ))}
              <td style={{ width: 40 }}>
                <button type="button" className="btn small ghost" onClick={() => onChange(list.filter((_, n) => n !== j))} aria-label="줄 지우기">
                  ×
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn small soft" onClick={() => onChange([...list, {}])}>
        + {addLabel}
      </button>
    </div>
  );
}

export default function SettingsForm({ initial, initialEmail = '', onSave, saveLabel = '저장하기' }) {
  const [s, setS] = useState({ ...DEFAULT_SETTINGS, ...(initial || {}) });
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const up = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const off = new Set(s.off || []);

  async function save() {
    setMsg('');
    if (!s.center.trim()) return setMsg('어린이집 이름을 넣어 주세요.');
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email.trim()) || /@(hanmail\.net|daum\.net|kakao\.com)$/i.test(email.trim())) return setMsg('메일 주소를 확인해 주세요. 한메일(hanmail.net·daum.net)은 메일이 잘 안 들어와서 쓸 수 없어요. 네이버·구글 메일을 권해요.');
    setBusy(true);
    try {
      await onSave(s, email.trim());
    } catch (e) {
      setMsg(e.message || String(e));
    }
    setBusy(false);
  }

  return (
    <div>
      <section className="card">
        <div className="sec">🏫 1. 우리 원 정보</div>
        <div className="fields" style={{ marginTop: 0 }}>
          <div className="grid2">
            <div className="field"><label className="flabel">어린이집 이름<i className="req">*</i></label><input value={s.center} onChange={(e) => up('center', e.target.value)} placeholder="예: 푸른들어린이집" /></div>
            <div className="field"><label className="flabel">원장 이름</label><input value={s.director} onChange={(e) => up('director', e.target.value)} /></div>
          </div>
          <div className="grid2">
            <div className="field"><label className="flabel">동의서를 받을 메일<i className="req">*</i></label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="네이버·구글 메일 (한메일 제외)" /></div>
            <div className="field"><label className="flabel">어린이집 전화</label><input value={s.phone} onChange={(e) => up('phone', e.target.value)} placeholder="000-000-0000" /></div>
          </div>
          <div className="grid2">
            <div className="field"><label className="flabel">학년도</label><input value={s.year} onChange={(e) => up('year', e.target.value)} /></div>
            <div className="field"><label className="flabel">반 이름(쉼표로)</label><input value={s.classes} onChange={(e) => up('classes', e.target.value)} placeholder="예: 햇살반(만0세), 꽃잎반(만1세)" /></div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="sec">⏰ 2. 운영시간 · 응급 · 차량</div>
        <div className="fields" style={{ marginTop: 0 }}>
          <div className="grid2">
            <div className="field"><label className="flabel">운영 시작</label><input type="time" value={s.open} onChange={(e) => up('open', e.target.value)} /></div>
            <div className="field"><label className="flabel">운영 끝</label><input type="time" value={s.close} onChange={(e) => up('close', e.target.value)} /></div>
          </div>
          <div className="grid2">
            <div className="field"><label className="flabel">기본보육 시작</label><input type="time" value={s.basicStart} onChange={(e) => up('basicStart', e.target.value)} /></div>
            <div className="field"><label className="flabel">기본보육 끝(연장보육 시작)</label><input type="time" value={s.basicEnd} onChange={(e) => up('basicEnd', e.target.value)} /></div>
          </div>
          <div className="field"><label className="flabel">어린이집 지정 의료기관</label><input value={s.hospital} onChange={(e) => up('hospital', e.target.value)} placeholder="예: ○○소아청소년과의원" /></div>
          <label className={'field confirm' + (s.vehicle ? ' on' : '')}>
            <input type="checkbox" checked={s.vehicle} onChange={(e) => up('vehicle', e.target.checked)} />
            <span>어린이집 차량(어린이통학버스)을 운행해요</span>
          </label>
        </div>
      </section>

      <section className="card">
        <div className="sec">🎨 3. 특별활동</div>
        <p className="sub">부모님 화면의 「특별활동 참여 동의」에 표로 나와요. 운영하지 않으면 비워 두세요. 「대상 반」에 <b>만3~5세</b>·<b>햇살반, 별반</b>처럼 적으면 그 반 아이의 부모님께만 보여요(비우면 모든 반).</p>
        <RowsEditor
          cols={[{ k: 'name', label: '명칭', w: '15%' }, { k: 'cls', label: '대상 반', w: '14%' }, { k: 'content', label: '내용' }, { k: 'times', label: '주/월 횟수', w: '11%' }, { k: 'day', label: '요일', w: '9%' }, { k: 'time', label: '시간', w: '12%' }, { k: 'cost', label: '비용(원)', w: '11%' }]}
          rows={s.special || []}
          onChange={(r) => up('special', r)}
          addLabel="특별활동 추가"
        />
      </section>

      <section className="card">
        <div className="sec">💳 4. 기타 필요경비</div>
        <p className="sub">「기타 필요경비 수납 동의」에 표로 나와요. 금액은 「만0세 10,000원 / 만1세 12,000원」처럼 적어도 돼요.</p>
        <RowsEditor cols={[{ k: 'item', label: '항목', w: '22%' }, { k: 'amount', label: '금액', w: '30%' }, { k: 'note', label: '내용' }]} rows={s.fees || []} onChange={(r) => up('fees', r)} addLabel="항목 추가" />
      </section>

      <section className="card">
        <div className="sec">📷 5. 사진·영상 활용 용도</div>
        <p className="sub">부모님이 용도마다 따로 동의/미동의를 고르세요. 우리 원에서 쓰는 용도만 남겨 두세요.</p>
        <div className="doclist">
          {PHOTO_USES.map((u) => {
            const on = (s.photoUses || []).includes(u.id);
            return (
              <label key={u.id} className={'docrow' + (on ? '' : ' off')}>
                <input type="checkbox" checked={on} onChange={(e) => up('photoUses', e.target.checked ? [...(s.photoUses || []), u.id] : (s.photoUses || []).filter((x) => x !== u.id))} />
                <span className="t">{u.label}</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="sec">📑 6. 받을 동의서 고르기</div>
        <p className="sub">체크를 풀면 부모님 화면에서 빠져요. (필수 문서는 그대로 두시는 걸 권해요)</p>
        <div className="doclist">
          {DOCS.map((d, i) => (
            <label key={d.id} className={'docrow' + (off.has(d.id) ? ' off' : '')}>
              <input type="checkbox" checked={!off.has(d.id)} onChange={(e) => up('off', e.target.checked ? [...off].filter((x) => x !== d.id) : [...off, d.id])} />
              <span className="t">{i + 1}. {d.title}</span>
              <span className="tag" style={{ background: TAG_COLOR[d.tag] }}>{d.tag}</span>
            </label>
          ))}
        </div>
      </section>

      {msg ? <div className="err">{msg}</div> : null}
      <button className="btn primary big" style={{ display: 'flex', margin: '16px auto 0' }} disabled={busy} onClick={save}>
        {busy ? '저장하는 중…' : saveLabel}
      </button>
    </div>
  );
}

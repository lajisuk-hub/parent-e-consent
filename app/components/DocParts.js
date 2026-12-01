'use client';
// 문서 본문(블록)과 입력 칸(필드)을 그리는 부품
import { visibleFields } from '../lib/docs';

export function Blocks({ blocks }) {
  return (
    <div className="blocks">
      {blocks.map((b, i) => {
        if (b.h) return <h4 key={i}>{b.h}</h4>;
        if (b.p) return <p key={i}>{b.p}</p>;
        if (b.note) return <div key={i} className="note">{b.note}</div>;
        if (b.list)
          return (
            <ul key={i}>
              {b.list.map((t, j) => (
                <li key={j}>{t}</li>
              ))}
            </ul>
          );
        if (b.table)
          return (
            <div key={i} className="tblwrap">
              <table className="tbl">
                <thead>
                  <tr>{b.table.head.map((h, j) => <th key={j}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {b.table.rows.map((r, j) => (
                    <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        return null;
      })}
    </div>
  );
}

export function Fields({ doc, inst, v, set }) {
  const put = (k, val) => set({ ...v, [k]: val });
  return (
    <div className="fields">
      {visibleFields(doc, inst, v).map((f) => {
        const val = v[f.k];
        const star = f.required ? <i className="req">*</i> : null;
        if (f.type === 'agree')
          return (
            <div key={f.k} className="field agree">
              <div className="flabel">
                {f.label}
                {star}
              </div>
              {f.help ? <div className="fhelp">{f.help}</div> : null}
              <div className="yn">
                <button type="button" className={val === 'yes' ? 'on yes' : ''} onClick={() => put(f.k, 'yes')}>
                  {val === 'yes' ? '✔ ' : ''}동의함
                </button>
                <button type="button" className={val === 'no' ? 'on no' : ''} onClick={() => put(f.k, 'no')}>
                  {val === 'no' ? '✔ ' : ''}동의하지 않음
                </button>
              </div>
              {f.mustYes && val === 'no' ? <div className="warn">{f.mustYes}</div> : null}
            </div>
          );
        if (f.type === 'confirm')
          return (
            <label key={f.k} className={'field confirm' + (val ? ' on' : '')}>
              <input type="checkbox" checked={Boolean(val)} onChange={(e) => put(f.k, e.target.checked)} />
              <span>{f.label}</span>
            </label>
          );
        if (f.type === 'radio' || f.type === 'checks') {
          const multi = f.type === 'checks';
          const arr = Array.isArray(val) ? val : [];
          return (
            <div key={f.k} className="field">
              <div className="flabel">
                {f.label}
                {star}
              </div>
              <div className="chips">
                {f.options.map((o) => {
                  const on = multi ? arr.includes(o) : val === o;
                  return (
                    <button
                      type="button"
                      key={o}
                      className={on ? 'on' : ''}
                      onClick={() => put(f.k, multi ? (on ? arr.filter((x) => x !== o) : [...arr, o]) : o)}
                    >
                      {on ? '✔ ' : ''}
                      {o}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }
        if (f.type === 'rows') {
          const rows = Array.isArray(val) && val.length ? val : [{}];
          const setRow = (j, k, x) => put(f.k, rows.map((r, n) => (n === j ? { ...r, [k]: x } : r)));
          return (
            <div key={f.k} className="field">
              <div className="flabel">
                {f.label}
                {star}
              </div>
              {rows.map((r, j) => (
                <div key={j} className="rowin">
                  {f.cols.map((c) => (
                    <input key={c.k} placeholder={c.label + (c.ph ? ` (${c.ph})` : '')} value={r[c.k] || ''} onChange={(e) => setRow(j, c.k, e.target.value)} />
                  ))}
                  {rows.length > 1 ? (
                    <button type="button" className="x" onClick={() => put(f.k, rows.filter((_, n) => n !== j))} aria-label="줄 지우기">
                      ×
                    </button>
                  ) : null}
                </div>
              ))}
              {rows.length < (f.max || 5) ? (
                <button type="button" className="btn small ghost" onClick={() => put(f.k, [...rows, {}])}>
                  + 한 줄 더
                </button>
              ) : null}
            </div>
          );
        }
        return (
          <div key={f.k} className="field">
            <label className="flabel" htmlFor={'f_' + f.k}>
              {f.label}
              {star}
            </label>
            {f.type === 'area' ? (
              <textarea id={'f_' + f.k} rows={3} placeholder={f.ph || ''} value={val || ''} onChange={(e) => put(f.k, e.target.value)} />
            ) : (
              <input id={'f_' + f.k} type={f.type === 'time' ? 'time' : 'text'} placeholder={f.ph || ''} value={val || ''} onChange={(e) => put(f.k, e.target.value)} />
            )}
          </div>
        );
      })}
    </div>
  );
}

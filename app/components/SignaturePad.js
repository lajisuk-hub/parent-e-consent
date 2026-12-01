'use client';
// 손가락(또는 마우스)으로 서명하는 칸 — enroll-letter 것을 고쳐 씀.
// value(그림 주소)가 있으면 그 서명을 보여 주고, prev(앞 장 서명)가 있으면 「앞 장과 같은 서명 넣기」 단추.
// 휴대폰은 손 뗄 때 주소창이 숨으며 resize가 나므로, 칸 크기가 그대로면 아무것도 지우지 않는다.
import { useEffect, useRef, useState } from 'react';

export default function SignaturePad({ name, value, prev, onChange }) {
  const ref = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const saved = useRef(value || '');
  const [has, setHas] = useState(Boolean(value));

  const paint = (src) => {
    const c = ref.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    if (!src) return;
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0, r.width, r.height);
    img.src = src;
  };

  useEffect(() => {
    const c = ref.current;
    let size = '';
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const next = `${Math.round(r.width)}x${Math.round(r.height)}@${dpr}`;
      if (next === size) return;
      size = next;
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      const ctx = c.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#13233f';
      ctx.lineWidth = 3;
      paint(saved.current);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // 다른 문서로 넘어가 value가 바뀌면 다시 그린다
  useEffect(() => {
    if ((value || '') !== saved.current) {
      saved.current = value || '';
      setHas(Boolean(value));
      paint(saved.current);
    }
  }, [value]);

  const pos = (e) => {
    const r = ref.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e) => {
    e.preventDefault();
    ref.current.setPointerCapture?.(e.pointerId);
    drawing.current = true;
    last.current = pos(e);
    const ctx = ref.current.getContext('2d');
    ctx.beginPath();
    ctx.arc(last.current.x, last.current.y, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = '#13233f';
    ctx.fill();
  };
  const move = (e) => {
    if (!drawing.current) return;
    e.preventDefault();
    const p = pos(e);
    const ctx = ref.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    setHas(true);
    saved.current = ref.current.toDataURL('image/png');
    onChange && onChange(saved.current);
  };
  const clear = () => {
    saved.current = '';
    setHas(false);
    paint('');
    onChange && onChange('');
  };
  const usePrev = () => {
    saved.current = prev;
    setHas(true);
    paint(prev);
    onChange && onChange(prev);
  };

  return (
    <div className="signbox">
      <div className="signline">
        <span>
          보호자 <b>{name || '(이름)'}</b> (서명)
        </span>
        <span className="signbtns">
          {prev && !has ? (
            <button type="button" className="btn small soft" onClick={usePrev}>
              ✍️ 앞 장과 같은 서명 넣기
            </button>
          ) : null}
          <button type="button" className="btn small ghost" onClick={clear}>
            다시 쓰기
          </button>
        </span>
      </div>
      <div className={'signpad' + (has ? ' done' : '')}>
        {!has ? <div className="ghosttxt">여기에 손가락으로 서명해 주세요</div> : null}
        <canvas ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} />
      </div>
    </div>
  );
}

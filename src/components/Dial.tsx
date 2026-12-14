import { useRef } from 'react';
import './dial.css';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  text: string;
  color?: string;
  logarithmic?: boolean;
  reset?: number;
  onChange(value: number): void;
}

export function Dial({ label, value, min, max, step, text, color, logarithmic, reset, onChange }: Props) {
  const drag = useRef<{ id: number; y: number; position: number } | null>(null);
  const position = logarithmic ? Math.log(value/min)/Math.log(max/min) : (value-min)/(max-min);
  function update(n: number) {
    const rounded = +(min + Math.round((n-min)/step)*step).toFixed(4);
    onChange(Math.min(max, Math.max(min, rounded)));
  }
  return <span className="sd-dial" role="slider" tabIndex={0} aria-label={label}
    aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text}
    style={{ color }} title={reset === undefined ? 'Drag vertically or use arrow keys' : 'Drag vertically · Double-click to reset'}
    onPointerDown={e => {
      if (e.button !== 0 || !e.isPrimary) return;
      e.currentTarget.focus({preventScroll:true});
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id:e.pointerId, y:e.clientY, position };
    }}
    onPointerMove={e => {
      const start = drag.current;
      if (start?.id !== e.pointerId) return;
      const p = Math.max(0, Math.min(1, start.position + (start.y-e.clientY)/160));
      update(logarithmic ? min*(max/min)**p : min+p*(max-min));
    }}
    onLostPointerCapture={() => { drag.current = null; }}
    onDoubleClick={() => { if (reset !== undefined) update(reset); }}
    onKeyDown={e => {
      const delta = logarithmic && !e.shiftKey ? Math.max(step, value*.05) : step;
      const keys: Record<string,number> = {ArrowUp:value+delta, ArrowRight:value+delta,
        ArrowDown:value-delta, ArrowLeft:value-delta, Home:min, End:max,
        PageUp:value+delta*10, PageDown:value-delta*10};
      if (Object.hasOwn(keys,e.key)) { e.preventDefault(); update(keys[e.key]); }
    }}>
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="27" pathLength="360" strokeDasharray="270 90" stroke="#82948f" />
      <circle cx="30" cy="30" r="27" pathLength="360" strokeDasharray={position*270+' 360'} stroke="currentColor" />
    </svg>
    <span style={{transform:'rotate('+(-135+position*270)+'deg)'}}/>
  </span>;
}

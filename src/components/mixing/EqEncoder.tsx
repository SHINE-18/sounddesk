import { useEffect, useState } from 'react';
import { Dial } from '../Dial';

interface Props {
  label: string; unit: string; color: string; value: number;
  min: number; max: number; step: number; logarithmic?: boolean; change(value: number): void;
}

export function EqEncoder(props: Props) {
  const { label, unit, value, color, min, max, step, logarithmic } = props;
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  function commit() {
    const n = Number(draft);
    if (draft.trim() && Number.isFinite(n)) {
      const rounded = +Math.min(max, Math.max(min, Math.round(n/step)*step)).toFixed(2);
      if (rounded !== value) props.change(rounded);
      setDraft(String(rounded));
    } else setDraft(String(value));
  }
  return <div className="peq-encoder"><Dial {...{label,value,min,max,step,color,logarithmic}} text={value+" "+unit} onChange={props.change}/>
    <label><span>{label}</span><span className="peq-number"><input aria-label={label} type="number" min={min} max={max} step={step} value={draft}
      onChange={e=>setDraft(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur();}}/><small>{unit}</small></span></label>
  </div>;
}


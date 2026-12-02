import { useEffect, useRef, useState } from 'react';

interface Dial {
  node(): HTMLElement;
  setProperty(key: string, value: unknown): void;
  setValue(value: number): void;
  addListener(listener: (dial: Dial, value: number) => void): void;
  dispose(): void;
}
declare global { interface Window { pureknob?: { createKnob(w: number, h: number): Dial } } }

interface Props {
  label: string; unit: string; color: string; value: number;
  min: number; max: number; step: number; logarithmic?: boolean; change(value: number): void;
}

export function EqEncoder(props: Props) {
  const { label, unit, value, color, min, max, step, logarithmic } = props;
  const host = useRef<HTMLSpanElement>(null), dial = useRef<Dial | null>(null);
  const current = useRef(props), syncing = useRef(false);
  current.current = props;
  const encode = (n: number) => logarithmic ? Math.log(n/min)/Math.log(max/min) : (n-min)/(max-min);
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    const knob = window.pureknob?.createKnob(49,49);
    if (!knob) return;
    knob.setProperty('angleStart', -0.75*Math.PI);
    knob.setProperty('angleEnd', 0.75*Math.PI);
    knob.setProperty('trackWidth', .18);
    knob.setProperty('needle', true);
    knob.setProperty('colorBG', '#34414d');
    knob.setProperty('fnValueToString', () => '');
    knob.setProperty('valMax', 1000);
    const decode = (position: number) => {
      const p = current.current;
      const raw = p.logarithmic ? p.min*(p.max/p.min)**(position/1000) : p.min + position/1000*(p.max-p.min);
      return Math.min(p.max, Math.max(p.min, +(Math.round(raw/p.step)*p.step).toFixed(2)));
    };
    knob.setProperty('fnStringToValue', (text: string) => {
      const p = current.current;
      const n = Math.max(p.min, Math.min(p.max, Number.parseFloat(text)));
      if (!Number.isFinite(n)) return knobPosition();
      return 1000*(p.logarithmic ? Math.log(n/p.min)/Math.log(p.max/p.min) : (n-p.min)/(p.max-p.min));
    });
    function knobPosition() {
      const p = current.current;
      return 1000*(p.logarithmic ? Math.log(p.value/p.min)/Math.log(p.max/p.min) : (p.value-p.min)/(p.max-p.min));
    }
    knob.addListener((_, pos) => { if (!syncing.current) current.current.change(decode(pos)); });
    host.current!.append(knob.node()); dial.current=knob;
    return () => { dial.current=null; knob.dispose(); };
  }, []);
  useEffect(() => {
    syncing.current = true;
    dial.current?.setProperty('colorFG', color);
    dial.current?.setValue(1000*encode(value));
    syncing.current = false;
    setDraft(String(value));
  }, [value, color, min, max, logarithmic]);
  function commit() {
    const n = Number(draft);
    if (draft.trim() && Number.isFinite(n)) {
      const rounded = +Math.min(max, Math.max(min, Math.round(n/step)*step)).toFixed(2);
      if (rounded !== value) props.change(rounded);
      setDraft(String(rounded));
    } else setDraft(String(value));
  }
  return <div className="peq-encoder"><span className="peq-dial" ref={host} aria-hidden="true"/>
    <label><span>{label}</span><span className="peq-number"><input aria-label={label} type="number" min={min} max={max} step={step} value={draft}
      onChange={e=>setDraft(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur();}}/><small>{unit}</small></span></label>
  </div>;
}


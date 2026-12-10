import { useEffect, useRef, useState } from 'react';
import { Activity, Pause, Play } from 'lucide-react';
import { frequencyLabel } from '../../audio/systemAnalysis';
import type { Measurement } from '../../audio/useMeasurement';

const ticks = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
const columns = 240, rows = 64;
function example(x: number, t: number) {
  const hump = (center: number, width: number, gain: number) => gain * Math.exp(-((x-center)**2) / width);
  const detail = Math.sin(143*x + t) * Math.cos(81*x - t/4) + 0.5 * Math.sin(277*x+t);
  return -70 + hump(.27,.029,36) + hump(.56,.034,24) + hump(.81,.005,14) + 4*Math.sin(32*x+t/6) + detail * 5;
}
const stops = [[13,20,32], [25,36,67], [56,66,120], [92,93,151], [151,135,170], [243,187,111], [255,225,161]];
function color(v: number) {
  const t = Math.max(0, Math.min(0.999, (v + 86) / 62)) * (stops.length - 1);
  const i = Math.floor(t), f = t - i;
  return stops[i].map((n, k) => Math.round(n + f * (stops[i+1][k]-n)));
}

export function Spectrum({ desk }: { desk: Measurement }) {
  const canvas = useRef<HTMLCanvasElement>(null), history = useRef<Float32Array[]>([]);
  const [frozen, setFrozen] = useState(false), freeze = useRef(false);
  const [view, setView] = useState<'Both' | 'RTA' | 'Spectrogram'>('Both');
  const live = desk.status === 'live', rate = desk.input?.context.sampleRate || 48000;
  const bins = desk.bins;
  useEffect(() => { freeze.current = frozen; }, [frozen]);
  useEffect(() => {
    history.current = live ? [] : Array.from({ length: rows }, (_, j) => Float32Array.from({ length: columns }, (_, i) => example(i/(columns-1), j * 0.09)));
    setFrozen(false); freeze.current = false;
  }, [live, rate]);
  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d');
    if (!ctx) return;
    const context = ctx;
    const heat = document.createElement('canvas');
    heat.width = columns; heat.height = rows;
    const hctx = heat.getContext('2d')!;
    const palette = Array.from({ length: 121 }, (_, i) => color(i - 110));
    const maxHz = Math.min(rate/2, 20000);
    function paint(advance: boolean) {
      const w = el.clientWidth, h = el.clientHeight;
      if (w < 1 || h < 1) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(w*dpr) || el.height !== Math.round(h*dpr)) {
        el.width = Math.round(w*dpr); el.height = Math.round(h*dpr);
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const left = 38, right = w - 13, top = 10, bottom = h - 26, width = right - left;
      const plotBottom = view === 'Both' ? top + (bottom-top)*0.60 : bottom;
      const xOf = (hz: number) => left + Math.log(hz / 20) / Math.log(maxHz/20) * width;
      if (live && advance && !freeze.current) {
        const snapshot = Float32Array.from({ length: columns }, (_, i) => {
          const f = 20 * (maxHz/20) ** (i/(columns-1)), end = f * (maxHz/20) ** (1/(columns-1));
          const lo = Math.max(1, Math.round(f * 8192 / rate)), hi = Math.min(bins.current.length-1, Math.max(lo, Math.round(end*8192/rate)-1));
          let max = -100;
          for (let k = lo; k <= hi; k++) max = Math.max(max, bins.current[k]);
          return max;
        });
        history.current.unshift(snapshot);
        if (history.current.length > rows) history.current.pop();
      }
      context.fillStyle = '#132520'; context.fillRect(0, 0, w, h);
      context.font = '10px Consolas, monospace'; context.lineWidth = 1;
      if (view !== 'RTA') {
        const data = hctx.createImageData(columns, rows);
        history.current.forEach((row, j) => row.forEach((value, i) => {
          const rgb = palette[Math.max(0, Math.min(120, Math.round(value + 110)))], k = (j*columns+i)*4;
          data.data[k] = rgb[0]; data.data[k+1] = rgb[1]; data.data[k+2] = rgb[2]; data.data[k+3] = 255;
        }));
        hctx.putImageData(data, 0, 0);
        const y = view === 'Both' ? plotBottom + 16 : top;
        context.drawImage(heat, left, y, width, bottom-y);
        context.fillStyle = '#95a4b2'; context.textAlign = 'right';
        context.fillText('0s', left-7, y+9); context.fillText('16s', left-7, bottom-2);
      }
      for (const f of ticks.filter(f => f <= maxHz && (w > 520 || [20,100,500,2000,10000].includes(f)))) {
        const x = xOf(f);
        context.strokeStyle = '#98b5c320'; context.beginPath(); context.moveTo(x,top); context.lineTo(x,bottom); context.stroke();
        context.fillStyle = '#a1aeb9'; context.textAlign = f === 20000 ? 'right' : 'center';
        context.fillText(frequencyLabel(f), x, h-7);
      }
      if (view === 'Spectrogram') return;
      const yOf = (db: number) => top + Math.max(0, Math.min(1, -db/90)) * (plotBottom-top);
      for (const db of [0,-18,-36,-54,-72,-90]) {
        const y = yOf(db);
        context.strokeStyle = '#90a7b522'; context.beginPath(); context.moveTo(left,y); context.lineTo(right,y); context.stroke();
        context.fillStyle='#9aa8b2'; context.textAlign='right'; context.fillText(String(db), left-8, y+4);
      }
      const row = history.current[0]; if (!row) return;
      context.beginPath();
      row.forEach((db, i) => { const x = left + i/(columns-1)*width; if (!i) context.moveTo(x,yOf(db)); else context.lineTo(x,yOf(db)); });
      context.strokeStyle='#8ee8d0'; context.lineWidth=1.8; context.stroke();
      context.lineTo(right,plotBottom); context.lineTo(left,plotBottom); context.closePath();
      const fill = context.createLinearGradient(0,top,0,plotBottom);
      fill.addColorStop(0,'#69dcb374'); fill.addColorStop(1,'#69dcb307'); context.fillStyle=fill; context.fill();
    }
    const observer = new ResizeObserver(() => paint(false)); observer.observe(el);
    paint(true);
    const timer = live ? window.setInterval(() => paint(true), 250) : undefined;
    return () => { observer.disconnect(); clearInterval(timer); };
  }, [live, rate, bins, view]);
  return <section id="spectrum" className="lc-panel lc-spectrum">
    <div className="lc-panel-head"><div><span className="lc-kicker"><Activity size={13}/> Frequency domain</span><h2>Spectrum analyzer</h2></div>
      <button className="lc-icon-btn" disabled={!live} aria-label={frozen ? 'Resume display' : 'Freeze display'} title={frozen ? 'Resume display' : 'Freeze display'} onClick={() => setFrozen(!frozen)}>{frozen ? <Play size={15}/> : <Pause size={15}/>}</button></div>
    <div className="lc-scope-tools"><div className="lc-segment">{(['Both','RTA','Spectrogram'] as const).map(v => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>)}</div><span className="lc-key"><i/> {live ? frozen ? 'Frozen' : 'Input' : 'Example trace'}</span></div>
    <canvas ref={canvas} aria-label={`${live ? 'Microphone' : 'Illustrative'} spectrum and frequency history on a logarithmic frequency axis`}/>
    <div className="lc-scope-foot"><span>20 Hz – {frequencyLabel(Math.min(rate/2,20000))} Hz</span><span>8,192 FFT · dBFS</span></div>
  </section>;
}


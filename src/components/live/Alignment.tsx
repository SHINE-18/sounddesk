import { useMemo, useRef, useState } from 'react';
import { Upload, AudioLines, Waves } from 'lucide-react';
import type { Measurement } from '../../audio/useMeasurement';
import { crossover, eqSuggestions, parseTrace, phaseAlignment, transferTrace, type Trace } from '../../audio/systemAnalysis';

type Way = 'Sub' | 'Main';
const ways: Way[] = ['Sub', 'Main'];
function example(way: Way): Trace {
  const sub = way === 'Sub';
  return { name: `Example · ${way}`, points: Array.from({ length: 241 }, (_, i) => {
    const hz = 20 * 1000 ** (i / 240);
    const db = -10 * Math.log10(1 + (sub ? hz / 160 : 55 / hz) ** 4) + (sub ? 0 : 6 * Math.exp(-(Math.log2(hz/400) ** 2) / 0.12));
    return { hz, db, phase: sub ? -360 * hz * 0.003 : 0 };
  }) };
}
function ResponsePlot({ traces, phase }: { traces: (Trace | null)[]; phase: boolean }) {
  const all = traces.flatMap(t => t?.points || []);
  if (!all.length) return null;
  const values = all.map(p => p.db).sort((a,b) => a-b);
  const max = Math.ceil(values[Math.floor(values.length * 0.98)] / 6)*6+6, min = max-48;
  const yOf = (n:number) => 12 + 110 * (phase ? (180 - ((n + 180) % 360 + 360) % 360 + 180) / 360 : Math.max(0,Math.min(1,(max-n)/(max-min))));
  return <svg className="lc-response" viewBox="0 0 660 150" role="img" aria-label={phase ? 'Measured phase versus frequency' : 'Sub and main frequency responses'}>
    {[0,1,2,3,4].map(i => <g key={i}><line x1="37" x2="642" y1={12+i*27.5} y2={12+i*27.5}/><text x="31" y={15+i*27.5} textAnchor="end">{phase ? 180-i*90 : max-i*12}</text></g>)}
    {[20,100,1000,10000,20000].map(f => { const x = 38+Math.log10(f/20)/3*602; return <g key={f}><line x1={x} x2={x} y1="12" y2="122"/><text x={x} y="141" textAnchor="middle">{f>=1000 ? f/1000+'k' : f}</text></g>; })}
    {traces.map((trace,index) => {
      let lastY = -1000;
      const points = trace?.points.filter(p=> p.hz >=20 && p.hz <=20000) || [];
      const d = points.map((p, i) => {
        const x = 38+Math.log10(p.hz/20)/3*602, y = yOf(phase ? p.phase : p.db);
        const lift = !i || (phase && Math.abs(y-lastY)>55) || p.hz/points[i-1].hz > 1.45;
        lastY=y; return `${lift?'M':'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      return <path key={index} d={d} stroke={index ? '#efbc79' : '#8ee8d0'} fill="none" strokeWidth="1.6"/>;
    })}
  </svg>;
}

export function Alignment({ desk }: { desk: Measurement }) {
  const [traces, setTraces] = useState<Record<Way, Trace | null>>({ Sub:null, Main:null });
  const [focus, setFocus] = useState('80'), [way, setWay] = useState<Way>('Main');
  const [chosen, setChosen] = useState<number[]>([]), [busy, setBusy] = useState(''), [error, setError] = useState('');
  const [phase, setPhase] = useState(false);
  const files = useRef<Partial<Record<Way, HTMLInputElement | null>>>({});
  function put(target: Way, t: Trace) { setTraces(prev => ({ ...prev, [target]:t })); setChosen([]); setError(''); }
  async function read(target: Way, file?: File) {
    if (!file) return;
    setBusy(target); setError('');
    try {
      if (/\.wav$/i.test(file.name)) {
        if (file.size > 64*1024*1024) throw Error('Use a stereo WAV excerpt smaller than 64 MB.');
        const context = new AudioContext();
        try {
          const buffer = await context.decodeAudioData(await file.arrayBuffer());
          if (buffer.numberOfChannels !== 2) throw Error('A stereo WAV needs reference on the left and measurement on the right.');
          const end = Math.min(buffer.length, Math.round(buffer.sampleRate * 3));
          put(target, transferTrace(buffer.getChannelData(0).subarray(0,end), buffer.getChannelData(1).subarray(0,end), buffer.sampleRate, file.name));
        } finally { await context.close(); }
      } else {
        if (file.size > 8*1024*1024) throw Error('Use a trace file smaller than 8 MB.');
        put(target, parseTrace(await file.text(), file.name));
      }
    } catch(e) { setError(e instanceof Error ? e.message : 'Unable to read trace.'); } finally { setBusy(''); }
  }
  async function capture(target: Way) {
    setBusy(target); setError('');
    try { const pair = await desk.capture(); put(target, transferTrace(pair.ref,pair.mic,pair.rate, `Live · ${target}`)); }
    catch(e) { setError(e instanceof Error ? e.message : 'Capture failed.'); } finally { setBusy(''); }
  }
  const { Sub:sub, Main:main } = traces;
  const plot = useMemo(() => <ResponsePlot traces={[sub,main]} phase={phase}/>, [sub,main,phase]);
  const fit = useMemo(() => sub && main && +focus >= 30 && +focus <= 250 ? phaseAlignment(sub,main,+focus) : null, [sub,main,focus]);
  const xo = useMemo(()=>sub && main ? crossover(sub, main) : null,[sub,main]);
  const eq = useMemo(()=>traces[way] ? eqSuggestions(traces[way]!) : [],[traces,way]);
  const selectedFilters = eq.filter(filter => chosen.includes(filter.hz));
  const sheet = ['Frequency (Hz),Gain (dB),Q', ...selectedFilters.map(p => [p.hz,p.gain,p.q.toFixed(1)].join(','))].join('\r\n');
  const adjustment = (d: number, inv: boolean) => `${Math.abs(d) < 0.025 ? 'No added delay' : `Delay ${d>0?'sub':'mains'} by ${Math.abs(d).toFixed(2)} ms`} · ${inv ? 'invert sub polarity' : 'normal polarity'}`;
  return <div className="lc-stack">
    <section className="lc-panel lc-pad">
      <div className="lc-panel-head"><div><span className="lc-kicker"><Waves size={13}/> Transfer function</span><h2>Measurement traces</h2></div><button className="lc-btn" disabled={!!busy} onClick={()=>{ setTraces({Sub:example('Sub'), Main:example('Main')}); setChosen([]); setError(''); }}>Load example pair</button></div>
      <p>Measure each speaker separately from the same mic position and timing reference. Use equal gain and bypass the crossover filters you want to model.</p>
      <div className="lc-trace-grid">{ways.map(target=><div className="lc-trace-slot" key={target}>
        <span className={'lc-key '+(target==='Main'?'warm':'')}><i/>{target === 'Sub' ? 'Subwoofer' : 'Mains / low mids'}</span><strong>{busy===target?'Reading signal…':traces[target]?.name || 'Awaiting trace'}</strong>
        {traces[target]?.delayMs !== undefined && <small>Arrival delay {traces[target]!.delayMs!.toFixed(2)} ms · correlation {traces[target]!.correlation!.toFixed(2)}</small>}
        <div className="lc-actions"><button className="lc-btn" disabled={!!busy} onClick={()=>files.current[target]?.click()}><Upload size={14}/> Import</button>
        <button className="lc-btn" disabled={!!busy || desk.status!=='live'} onClick={()=>capture(target)}><AudioLines size={14}/> Capture 1 s</button></div>
        <input hidden type="file" accept=".txt,.csv,.tsv,.wav" aria-label={`Import ${target} trace`} ref={el=>{files.current[target]=el;}} onChange={e=>{void read(target,e.target.files?.[0]); e.target.value='';}}/>
      </div>)}</div>
      <p className="lc-note">Stereo input and WAV use left for reference and right for measurement. Use active broadband audio in the first three seconds of a WAV. The delay search spans ±100 ms. Text imports use Hz, dB and phase degrees.</p>
      {error && <p role="alert" className="lc-alert">{error}</p>}
      {(sub || main) && <><div className="lc-segment">{['Magnitude','Phase'].map((s,i)=><button key={s} aria-pressed={Number(phase)===i} onClick={()=>setPhase(Boolean(i))}>{s}</button>)}</div>{plot}</>}
    </section>
    <div className="lc-two"><section className="lc-panel lc-pad"><h2>Auto Phase</h2><label className="lc-field">Alignment frequency (Hz)<input type="number" min="30" max="250" value={focus} onChange={e=>setFocus(e.target.value)}/></label>
      <strong className="lc-result">{fit && fit.score > 0.65 ? adjustment(fit.delay,fit.invert) : sub && main ? 'Insufficient phase agreement or overlap' : 'Add both traces'}</strong><p>Fits phase and polarity over one octave around the selected frequency.</p></section>
      <section className="lc-panel lc-pad"><h2>Auto Crossover</h2><strong className="lc-big">{xo ? xo.hz+' Hz' : '—'}</strong>
      <p>{xo ? `LR4 · 24 dB/octave. ${adjustment(xo.delay,xo.invert)}. Predicted ripple ${xo.ripple.toFixed(1)} dB across two octaves.` : sub && main ? 'No candidate has sufficient usable overlap.' : 'Add both traces to compare 50–160 Hz Linkwitz–Riley crossover candidates.'}</p></section></div>
    <section className="lc-panel lc-pad"><div className="lc-panel-head"><div><h2>Auto EQ</h2><p>Review cuts against the median response. Select the filters you want on your console sheet.</p></div><select aria-label="EQ trace" value={way} onChange={e=>{setWay(e.target.value as Way);setChosen([]);}}>{ways.map(w=><option key={w}>{w}</option>)}</select></div>
      {eq.length ? eq.map(p=><label className="lc-filter" key={p.hz}><input type="checkbox" checked={chosen.includes(p.hz)} onChange={e=>setChosen(e.target.checked?[...chosen,p.hz]:chosen.filter(h=>h!==p.hz))}/><b>{p.hz} Hz</b><span>{p.gain} dB</span><span>Q {p.q.toFixed(1)}</span></label>) : <p className="lc-note">{traces[way] ? 'No response peaks exceed the 3 dB review threshold.' : 'Import or capture a trace to generate suggestions.'}</p>}
      {selectedFilters.length>0 && <div className="lc-actions lc-form">
        <a className="lc-btn" download={`sounddesk-${way.toLowerCase()}-eq.csv`} href={'data:text/csv;charset=utf-8,'+encodeURIComponent(sheet)}>Download console sheet</a>
        <small>Console sheet · {selectedFilters.length} selected</small>
      </div>}
    </section>
  </div>;
}


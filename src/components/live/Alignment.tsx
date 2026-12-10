import { useMemo, useRef, useState } from 'react';
import { Upload, AudioLines, Waves } from 'lucide-react';
import type { Measurement } from '../../audio/useMeasurement';
import { crossover, eqFir, filterMagnitude, frequencyLabel, impulseWav, modelEq, parseTrace, phaseAlignment, transferTrace, type Trace } from '../../audio/systemAnalysis';

type Way = 'Sub' | 'Main';
const ways: Way[] = ['Sub', 'Main'];
function example(way: Way): Trace {
  const sub = way === 'Sub';
  return { name: `Example · ${way}`, points: Array.from({ length: 241 }, (_, i) => {
    const hz = 20 * 1000 ** (i / 240);
    const bump = (center: number, width: number, gain: number) => gain * Math.exp(-(Math.log2(hz / center) ** 2) / width);
    const db = -10 * Math.log10(1 + (sub ? hz / 160 : 55 / hz) ** 4) +
      (sub ? bump(59, 0.08, 5) : bump(185, 0.07, 6) + bump(1450, 0.16, 7) + bump(660, 0.015, -11));
    return { hz, db, phase: sub ? -360 * hz * 0.003 : 0 };
  }) };
}
function ResponsePlot({ traces, phase, label }: { traces: (Trace | null)[]; phase: boolean; label?: string }) {
  const all = traces.flatMap(t => t?.points || []);
  if (!all.length) return null;
  const values = all.map(p => p.db).sort((a,b) => a-b);
  const max = Math.ceil(values[Math.floor(values.length * 0.98)] / 6)*6+6, min = max-48;
  const yOf = (n:number) => 12 + 110 * (phase ? (180 - ((n + 180) % 360 + 360) % 360 + 180) / 360 : Math.max(0,Math.min(1,(max-n)/(max-min))));
  return <svg className="lc-response" viewBox="0 0 660 150" role="img" aria-label={label ?? (phase ? 'Measured phase versus frequency' : 'Sub and main frequency responses')}>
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
      return <path key={index} d={d} stroke={['#8ee8d0', '#efbc79', '#e4eaf2'][index]} strokeDasharray={index === 1 && label ? '5 4' : undefined} fill="none" strokeWidth="1.6"/>;
    })}
  </svg>;
}

export function Alignment({ desk }: { desk: Measurement }) {
  const [traces, setTraces] = useState<Record<Way, Trace | null>>({ Sub:null, Main:null });
  const [focus, setFocus] = useState('80'), [way, setWay] = useState<Way>('Main');
  const [chosen, setChosen] = useState<number[]>([]), [busy, setBusy] = useState(''), [error, setError] = useState('');
  const [tilt, setTilt] = useState(0), [preview, setPreview] = useState(true);
  const [rate, setRate] = useState(48000), [taps, setTaps] = useState(2049);
  const [phase, setPhase] = useState(false);
  const files = useRef<Partial<Record<Way, HTMLInputElement | null>>>({});
  const eqHeading = useRef<HTMLHeadingElement>(null);
  function put(target: Way, t: Trace) { setTraces(prev => ({ ...prev, [target]:t })); setChosen([]); setError(''); }
  function loadExample(applyCuts = false) {
    const main = example('Main');
    setTraces({ Sub: example('Sub'), Main: main });
    setWay('Main');
    setChosen(applyCuts ? (modelEq(main, tilt, 75, 12000)?.filters ?? []).map(filter => filter.hz) : []);
    setPreview(true);
    setError('');
    if (applyCuts) requestAnimationFrame(() => {
      eqHeading.current?.focus({ preventScroll: true });
      eqHeading.current?.closest('section')?.scrollIntoView();
    });
  }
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
  const source = traces[way];
  const model = useMemo(() => source && modelEq(source, tilt, way === 'Sub' ? 30 : 75, way === 'Sub' ? 140 : 12000), [source, tilt, way]);
  const eq = model?.filters ?? [];
  const selectedFilters = eq.filter(filter => chosen.includes(filter.hz));
  const correction = (hz: number) => selectedFilters.reduce((sum, filter) => sum + filterMagnitude(hz, filter, rate), 0);
  const comparison = model && source && [
    source,
    { ...source, points: model.readings.map(p => ({ ...p, db: model.target(p.hz) })) },
    preview && selectedFilters.length ? { ...source, points: source.points.map(p => ({ ...p, db: p.db + correction(p.hz) })) } : null,
  ];
  const rmsError = (withEq: boolean) => model && Math.sqrt(model.readings.reduce((sum, p) => {
    return sum + (p.db + (withEq ? correction(p.hz) : 0) - model.target(p.hz)) ** 2;
  }, 0) / model.readings.length);
  const dip = model?.readings.reduce((lowest, p) => p.db - model.target(p.hz) < lowest.db - model.target(lowest.hz) ? p : lowest);
  const sheet = ['Frequency (Hz),Gain (dB),Q', ...selectedFilters.map(p => [p.hz,p.gain,p.q.toFixed(1)].join(','))].join('\r\n');
  function downloadFir() {
    const url = URL.createObjectURL(new Blob([impulseWav(eqFir(selectedFilters, taps, rate), rate)], { type: 'audio/wav' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sounddesk-${way.toLowerCase()}-${rate}hz-${taps}taps.wav`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const adjustment = (d: number, inv: boolean) => `${Math.abs(d) < 0.025 ? 'No added delay' : `Delay ${d>0?'sub':'mains'} by ${Math.abs(d).toFixed(2)} ms`} · ${inv ? 'invert sub polarity' : 'normal polarity'}`;
  return <div className="lc-stack">
    <section className="lc-panel lc-pad" id="measurement-traces">
      <div className="lc-panel-head"><div><span className="lc-kicker"><Waves size={13}/> Transfer function</span><h2>Measurement traces</h2></div><button className="lc-btn" disabled={!!busy} onClick={() => loadExample()}>Load example pair</button></div>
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
    <div className="lc-two" id="phase-alignment"><section className="lc-panel lc-pad"><h2>Auto Phase</h2><label className="lc-field">Alignment frequency (Hz)<input type="number" min="30" max="250" value={focus} onChange={e=>setFocus(e.target.value)}/></label>
      <strong className="lc-result">{fit && fit.score > 0.65 ? adjustment(fit.delay,fit.invert) : sub && main ? 'Insufficient phase agreement or overlap' : 'Add both traces'}</strong><p>Fits phase and polarity over one octave around the selected frequency.</p></section>
      <section className="lc-panel lc-pad"><h2>Auto Crossover</h2><strong className="lc-big">{xo ? xo.hz+' Hz' : '—'}</strong>
      <p>{xo ? `LR4 · 24 dB/octave. ${adjustment(xo.delay,xo.invert)}. Predicted ripple ${xo.ripple.toFixed(1)} dB across two octaves.` : sub && main ? 'No candidate has sufficient usable overlap.' : 'Add both traces to compare 50–160 Hz Linkwitz–Riley crossover candidates.'}</p></section></div>
    <section className="lc-panel lc-pad" id="auto-eq">
      <div className="lc-panel-head"><div><h2 ref={eqHeading} tabIndex={-1}>Auto EQ</h2><p>Shape peaks toward a target. Select the cuts you want to preview and export.</p></div>{!source && <button type="button" className="lc-btn" disabled={!!busy} onClick={() => loadExample(true)}>Try EQ example</button>}</div>
      <div className="lc-actions lc-form">
        <label className="lc-field">EQ trace<select value={way} onChange={e=>{setWay(e.target.value as Way);setChosen([]);}}>{ways.map(w=><option key={w}>{w}</option>)}</select></label>
        <label className="lc-field">Target<select value={tilt} onChange={event => {setTilt(Number(event.target.value)); setChosen([]);}}>
          <option value="0">Flat</option><option value="-1">Gentle tilt (−1 dB/octave)</option><option value="-2">Steeper tilt (−2 dB/octave)</option>
        </select></label>
        {model && <button className="lc-btn" type="button" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Hide predicted response' : 'Show predicted response'}</button>}
      </div>
      {comparison && <><ResponsePlot traces={comparison} phase={false} label="Original response, EQ target and selected correction prediction" />
        <div className="lc-actions lc-eq-legend">
          <span>Original response</span><span>Target</span>{preview && selectedFilters.length > 0 && <span>Predicted response</span>}
        </div>
        <p role="status">Target error over {way === 'Sub' ? '30–140 Hz' : '75 Hz–12 kHz'} · Original {rmsError(false)?.toFixed(2)} dB RMS{preview && selectedFilters.length > 0 && ` · Predicted ${rmsError(true)?.toFixed(2)} dB RMS`}</p>
      </>}
      {eq.length ? eq.map(p=><label className="lc-filter" key={p.hz}><input type="checkbox" aria-label={`Apply cut at ${p.hz} Hz`} checked={chosen.includes(p.hz)} onChange={e=>setChosen(e.target.checked?[...chosen,p.hz]:chosen.filter(h=>h!==p.hz))}/><b>{p.hz} Hz</b><span>{p.gain} dB</span><span>Q {p.q.toFixed(1)}</span></label>) : <p className="lc-note">{model ? 'No response peaks exceed the 3 dB review threshold.' : source ? 'Too little trace coverage in the working band.' : 'Load the example, import a trace or capture live to generate suggestions.'}</p>}
      {model && dip && model.target(dip.hz) - dip.db >= 3 && <p className="lc-note">Dip near {dip.hz >= 1000 ? frequencyLabel(dip.hz).replace('k', ' kHz') : `${frequencyLabel(dip.hz)} Hz`} left alone. Check nearby mic positions and speaker placement before boosting a dip.</p>}
      {selectedFilters.length>0 && <div className="lc-actions lc-form">
        <a className="lc-btn" download={`sounddesk-${way.toLowerCase()}-eq.csv`} href={'data:text/csv;charset=utf-8,'+encodeURIComponent(sheet)}>Download console sheet</a>
        <small>Console sheet · {selectedFilters.length} selected</small>
      </div>}
      {selectedFilters.length > 0 && <details className="lc-fir">
        <summary>Export FIR correction</summary>
        <p>The mono 32-bit float WAV contains a linear-phase approximation of the selected magnitude cuts. Match the processor’s sample rate and tap limit. More taps can reproduce sharper cuts and add latency.</p>
        <div className="lc-actions lc-form">
          <label className="lc-field">FIR sample rate<select value={rate} onChange={event => setRate(Number(event.target.value))}><option value="48000">48 kHz</option><option value="96000">96 kHz</option></select></label>
          <label className="lc-field">FIR tap count<select value={taps} onChange={event => setTaps(Number(event.target.value))}><option>1025</option><option>2049</option><option>4097</option><option>8193</option></select></label>
          <button className="lc-btn" type="button" onClick={downloadFir}>Download FIR WAV</button>
        </div>
        <p className="lc-note">Filter latency {((taps - 1) * 500 / rate).toFixed(2)} ms. Use the FIR or the equivalent PEQ cuts, then check the result with a fresh measurement.</p>
      </details>}
    </section>
  </div>;
}


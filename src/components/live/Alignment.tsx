import type { RoomTarget } from '../../audio/roomTarget';
import { ResponsePlot } from './ResponsePlot';
import { useSearchParams } from 'react-router-dom';
import { BandControls, flatBand, Guide, TuningLab } from './TuningLab';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Upload, AudioLines, Waves } from 'lucide-react';
import type { Measurement } from '../../audio/useMeasurement';
import { groupDelay, crossover, eqFir, filterMagnitude, frequencyLabel, impulseWav, modelEq, parseTrace, phaseAlignment, transferTrace, type Trace } from '../../audio/systemAnalysis';

type Way = 'Sub' | 'Main';
const ways: Way[] = ['Sub', 'Main'];
function example(way: Way): Trace {
  const sub = way === 'Sub';
  const points = Array.from({ length: 241 }, (_, i) => {
    const hz = 20 * 1000 ** (i / 240);
    const bump = (center: number, width: number, gain: number) => gain * Math.exp(-(Math.log2(hz / center) ** 2) / width);
    const db = -10 * Math.log10(1 + (sub ? hz / 160 : 55 / hz) ** 4) +
      (sub ? bump(59, 0.08, 5) : bump(185, 0.07, 6) + bump(1450, 0.16, 7) + bump(660, 0.015, -11));
    return { hz, db, phase: sub ? -360 * hz * 0.003 : 0 };
  });
  const coherence = points.map(({hz})=>({
    hz, value: sub ? .04+.91/(1+(hz/260)**3) : .96-.61*Math.exp(-(Math.log2(hz/660)**2)/.07)-.45/(1+(hz/45)**4)
  }));
  return {name:'Example · '+way,points,coherence,delayMs:sub?3:0};
}

function baselineKey(target:Way) { return 'sounddesk.baseline.v1.'+target; }
function readBaseline(target:Way):Trace|null {
  try {
    const trace=JSON.parse(localStorage.getItem(baselineKey(target)) ?? 'null');
    if (!trace || typeof trace.name!=='string' || !Array.isArray(trace.points) || trace.points.length<8) return null;
    if (!trace.points.every((p:Trace['points'][number])=>Number.isFinite(p.hz)&&p.hz>0&&Number.isFinite(p.db)&&Number.isFinite(p.phase))) return null;
    if (trace.coherence && (!Array.isArray(trace.coherence)||!trace.coherence.every((p:{hz:number;value:number})=>Number.isFinite(p.hz)&&p.value>=0&&p.value<=1))) return null;
    if (trace.delayMs!==undefined && !Number.isFinite(trace.delayMs)) return null;
    if (trace.correlation!==undefined && (!Number.isFinite(trace.correlation)||!Number.isFinite(trace.delayMs))) return null;
    return trace;
  } catch {return null;}
}
export function Alignment({ desk, active }: { desk: Measurement; active:boolean }) {
  const [params,setParams]=useSearchParams();
  const beginner=params.get('mode')==='beginner';
  const [manual,setManual]=useState({Sub:{...flatBand,hz:80},Main:flatBand});
  const [watch,setWatch]=useState<Way|null>(null);
  const [updates,setUpdates]=useState(0);
  const captureRef=useRef(desk.capture);
  captureRef.current=desk.capture;
  const run=useRef(0);
  const [traces, setTraces] = useState<Record<Way, Trace | null>>({ Sub:null, Main:null });
  const [focus, setFocus] = useState('80'), [way, setWay] = useState<Way>('Main');
  const [chosen, setChosen] = useState<number[]>([]), [busy, setBusy] = useState(''), [error, setError] = useState('');
  const [tilt, setTilt] = useState<RoomTarget>(params.get('target')==='worship'?'worship':0), [preview, setPreview] = useState(true);
  const [rate, setRate] = useState(48000), [taps, setTaps] = useState(2049);
  const [view,setView]=useState('Magnitude');
  const [saved,setSaved]=useState(()=>({Sub:readBaseline('Sub'),Main:readBaseline('Main')}));
  const [overlay,setOverlay]=useState({Sub:false,Main:false});
  function save(target:Way,trace:Trace|null) {
    try {
      if(trace) localStorage.setItem(baselineKey(target),JSON.stringify(trace));
      else localStorage.removeItem(baselineKey(target));
      setSaved(prev=>({...prev,[target]:trace}));
      setOverlay(prev=>({...prev,[target]:!!trace}));
      setError('');
    } catch {setError('Cannot save this trace. Check available browser storage.');}
  }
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
  useEffect(()=>{
    if(!watch) return;
    if(!active||beginner||desk.status!=='live') {setWatch(null);return;}
    const id=++run.current;
    setBusy(watch);
    setUpdates(0);
    setError('');
    async function follow(target:Way){
      try {
        while(id===run.current) {
          const pair=await captureRef.current();
          if(id!==run.current) break;
          const trace=transferTrace(pair.ref,pair.mic,pair.rate,'Live · '+target);
          put(target,trace);
          setUpdates(n=>n+1);
        }
      } catch(e){
        if(id===run.current) setError(e instanceof Error?e.message:'Capture failed.');
      } finally {
        if(id===run.current) setWatch(null);
        setBusy('');
      }
    }
    void follow(watch);
    return ()=>{run.current++;};
  },[watch,active,beginner,desk.status]);
  const { Sub:sub, Main:main } = traces;
  const plot = useMemo(() => {
    const lines=[sub,main,overlay.Sub?saved.Sub:null,overlay.Main?saved.Main:null];
    const quality=view==='Coherence';
    const delay=view==='Group delay';
    const displayed=delay?lines.map(t=>t && ({name:t.name,points:groupDelay(t).map(p=>({hz:p.hz,db:p.ms,phase:0}))})):lines;
    const missing=lines.filter(t=>t&&!t.coherence).map(t=>t!.name);
    return <>
      <ResponsePlot traces={displayed} delay={delay} phase={view==='Phase'} quality={quality}/>
      {delay && <p className="lc-note">Estimated group delay in milliseconds. Sparse phase data and noisy measurements can produce misleading values.</p>}
      {quality && <p className="lc-note">Higher percentages mean a more consistent relationship between reference and mic. Below 55%, SoundDesk excludes measured bins from EQ and alignment. Example curves are simulated.</p>}
      {quality && missing.length>0 && <p role="status">No coherence for {missing.join(', ')}. Capture stereo input or import a stereo WAV.</p>}
    </>;
  },[sub,main,overlay,saved,view]);
  const fit = useMemo(() => sub && main && +focus >= 30 && +focus <= 250 ? phaseAlignment(sub,main,+focus) : null, [sub,main,focus]);
  const xo = useMemo(()=>sub && main ? crossover(sub, main) : null,[sub,main]);
  const source = traces[way];
  const model = useMemo(() => source && modelEq(source, tilt, way === 'Sub' ? 30 : 75, way === 'Sub' ? 140 : 12000), [source, tilt, way]);
  const eq = model?.filters ?? [];
  const selectedFilters = eq.filter(filter => chosen.includes(filter.hz));
  if(model && manual[way].gain!==0) selectedFilters.push(manual[way]);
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
    <div className="lc-actions" id="tuning-modes">
      <div className="lc-segment">{['Beginner','Professional'].map((name,i)=>
        <button key={name} aria-pressed={beginner===(i===0)} onClick={()=>{
          const next=new URLSearchParams(params);
          if(i) next.delete('mode'); else next.set('mode','beginner');
          next.set('tool','alignment');
          setParams(next,{preventScrollReset:true});
        }}>{name}</button>)}</div>
      <small>{beginner?'Simulated room':'Stereo input or imported measurements'}</small>
    </div>
    <div hidden={!beginner}><TuningLab target={tilt} changeTarget={value=>{setTilt(value);setChosen([])}}/></div>
    <div hidden={beginner} className="lc-stack">
    <details className="lc-panel lc-pad lc-baseline"><summary>Guided tuning · Six steps</summary><Guide/></details>
    <section className="lc-panel lc-pad" id="measurement-traces">
      <div className="lc-panel-head"><div><span className="lc-kicker"><Waves size={13}/> Transfer function</span><h2>Measurement traces</h2></div><button className="lc-btn" disabled={!!busy} onClick={() => loadExample()}>Load example pair</button></div>
      <p>Measure each speaker separately from the same mic position and timing reference. Use equal gain and bypass the crossover filters you want to model.</p>
      <div className="lc-actions">
        {watch?<button className="lc-btn lc-primary" onClick={()=>{run.current++;setWatch(null);}}>Stop tracking {watch}</button>:
          ways.map(w=><button key={w} className="lc-btn" disabled={!!busy||desk.status!=='live'} onClick={()=>{setWay(w);setWatch(w);}}>Track {w} continuously</button>)}
        <small>{watch?updates+' captures · Updates about once per second':desk.status==='live'?'Reference left · Mic right':'Connect a stereo input for continuous tracking.'}</small>
      </div>
      <div className="lc-trace-grid">{ways.map(target=><div className="lc-trace-slot" key={target}>
        <span className={'lc-key '+(target==='Main'?'warm':'')}><i/>{target === 'Sub' ? 'Subwoofer' : 'Mains / low mids'}</span><strong>{busy===target && (!watch || !updates)?'Reading signal…':traces[target]?.name || 'Awaiting trace'}</strong>
        {traces[target]?.correlation !== undefined && <small>Arrival delay {traces[target]!.delayMs!.toFixed(2)} ms · correlation {traces[target]!.correlation!.toFixed(2)}</small>}
        <div className="lc-actions"><button className="lc-btn" disabled={!!busy} onClick={()=>files.current[target]?.click()}><Upload size={14}/> Import</button>
        <button className="lc-btn" disabled={!!busy || desk.status!=='live'} onClick={()=>capture(target)}><AudioLines size={14}/> Capture 1 s</button></div>
        <details className="lc-baseline"><summary>{saved[target]?'Saved comparison':'Save a comparison'}</summary>
          {saved[target] && <small>Saved locally · {saved[target]!.name}</small>}
          <div className="lc-actions">
            <button className="lc-btn" disabled={!traces[target] || (!!busy && !watch)} onClick={()=>save(target,traces[target])}>{saved[target]?'Replace saved':'Save trace'}</button>
            {saved[target] && <>
              <button className="lc-btn" disabled={!!busy} onClick={()=>put(target,saved[target]!)}>Recall</button>
              <button className="lc-btn" onClick={()=>save(target,null)}>Clear saved</button>
            </>}
          </div>
        </details>
        {saved[target] && <label className="lc-overlay"><input type="checkbox" checked={overlay[target]} onChange={()=>setOverlay(prev=>({...prev,[target]:!prev[target]}))}/> Show saved {target} (dashed)</label>}
        <input hidden type="file" accept=".txt,.csv,.tsv,.wav" aria-label={`Import ${target} trace`} ref={el=>{files.current[target]=el;}} onChange={e=>{void read(target,e.target.files?.[0]); e.target.value='';}}/>
      </div>)}</div>
      <details className="lc-baseline"><summary>Input routing and file formats</summary><p className="lc-note">Stereo input and WAV use left for reference and right for measurement. Use active broadband audio in the first three seconds of a WAV. The delay search spans ±100 ms. Text imports use Hz, dB and phase degrees.</p></details>
      {error && <p role="alert" className="lc-alert">{error}</p>}
      {(sub || main || overlay.Sub || overlay.Main) && <><div className="lc-segment">{['Magnitude','Phase','Coherence','Group delay'].map(s=><button key={s} aria-pressed={view===s} onClick={()=>setView(s)}>{s}</button>)}</div>{plot}</>}
    </section>
    <div className="lc-two" id="phase-alignment"><section className="lc-panel lc-pad"><h2>Auto Phase</h2><label className="lc-field">Alignment frequency (Hz)<input type="number" min="30" max="250" value={focus} onChange={e=>setFocus(e.target.value)}/></label>
      <strong className="lc-result">{fit && fit.score > 0.65 ? adjustment(fit.delay,fit.invert) : sub && main ? 'Insufficient phase agreement or overlap' : 'Add both traces'}</strong><p>Fits phase and polarity over one octave around the selected frequency.</p></section>
      <section className="lc-panel lc-pad"><h2>Auto Crossover</h2><strong className="lc-big">{xo ? xo.hz+' Hz' : '—'}</strong>
      <p>{xo ? `LR4 · 24 dB/octave. ${adjustment(xo.delay,xo.invert)}. Predicted ripple ${xo.ripple.toFixed(1)} dB across two octaves.` : sub && main ? 'No candidate has sufficient usable overlap.' : 'Add both traces to compare 50–160 Hz Linkwitz–Riley crossover candidates.'}</p></section></div>
    <section className="lc-panel lc-pad" id="auto-eq">
      <div className="lc-panel-head"><div><h2 ref={eqHeading} tabIndex={-1}>Auto EQ</h2><p>Shape peaks toward a target. Select the cuts you want to preview and export.</p></div>{!source && <button type="button" className="lc-btn" disabled={!!busy} onClick={() => loadExample(true)}>Try EQ example</button>}</div>
      <div className="lc-actions lc-form">
        <label className="lc-field">EQ trace<select value={way} onChange={e=>{setWay(e.target.value as Way);setChosen([]);}}>{ways.map(w=><option key={w}>{w}</option>)}</select></label>
        <label className="lc-field">Target<select value={tilt} onChange={event => {setTilt(event.target.value==='worship'?'worship':Number(event.target.value)); setChosen([]);}}>
          <option value="0">Flat</option><option value="worship">Collaborate Worship · Room EQ</option><option value="-1">Gentle tilt (−1 dB/octave)</option><option value="-2">Steeper tilt (−2 dB/octave)</option>
        </select></label>
        {model && <button className="lc-btn" type="button" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Hide predicted response' : 'Show predicted response'}</button>}
      </div>
      {tilt==='worship' && <p className="lc-note">Approximate room target, aligned to this trace. Review cuts on the combined system at several seats. The bass rise is a reference, not a boost preset.</p>}
      {comparison && <><ResponsePlot traces={comparison} phase={false} label="Original response, EQ target and selected correction prediction" />
        <div className="lc-actions lc-eq-legend">
          <span>Original response</span><span>Target</span>{preview && selectedFilters.length > 0 && <span>Predicted response</span>}
        </div>
        <BandControls band={manual[way]} set={band=>{setManual(prev=>({...prev,[way]:band}));setPreview(true);}}/>
        <small>Manual EQ updates the prediction and exports only. Apply settings on your console to measure the change.</small>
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
    </div>
  </div>;
}


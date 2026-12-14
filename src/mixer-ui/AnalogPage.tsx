import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Play, Square, RotateCcw } from 'lucide-react';
import { Dial } from '../components/Dial';
import { soundDeskAudio } from '../audio-engine/audioEngine';
import { makeLoop, names as bandNames, neutral, response, settings, type Strip } from '../audio-engine/analog';
import { Compressor, EarGame, GainDrill, Snapshots, type Question } from './Practice';
import { VocalInput } from './VocalInput';
import '../styles/analog.css';

const flatBand = bandNames.map(()=>neutral);

const controls = [
  ['gain','Gain',-24,24,.5,'#ffb56e'],
  ['high','High · 6 kHz',-12,12,.5,'#9cceff'],
  ['mid','Mid',-12,12,.5,'#80edc5'],
  ['frequency','Sweep',120,8000,1,'#80edc5'],
  ['q','Width · Q',.3,6,.1,'#80edc5'],
  ['low','Low · 100 Hz',-12,12,.5,'#9cceff'],
  ['pan','Pan',-100,100,1,'#f7d28a'],
] as const;
const db = (n:number) => n === -60 ? '−∞ dB' : (n>0?'+':'')+n+' dB';
const hz = (n:number) => n >= 1000 ? +(n/1000).toFixed(3)+' kHz' : n+' Hz';
const x = (f:number) => 100*Math.log10(f/20)/3;

function Curve({strip,rate}:{strip:Strip; rate:number}) {
  const values = useMemo(() => response(settings(strip),strip.bypass,rate),[strip,rate]);
  const path = Array.from(values,(v,i) => (i?'L':'M')+i+' '+(90-v*5).toFixed(2)).join(' ');
  const mid = x(strip.frequency);
  return <div className="an-plot" role="img" aria-label={'EQ response. '+(strip.bypass?'Bypassed':'Mid '+db(strip.mid)+' at '+hz(strip.frequency))}>
    <small>dB</small><small>Hz</small>
    {[12,6,0,-6,-12].map(v => <span key={v} style={{top:(50-v*100/36)+'%'}}>{v>0?'+':''}{v}</span>)}
    {[20,100,500,2000,10000,20000].map(f => <i key={f} style={{left:x(f)+'%'}}><b>{f>=1000?f/1000+'k':f}</b></i>)}
    <svg viewBox="0 0 360 180" preserveAspectRatio="none" aria-hidden="true">
      <path d={path+' L360 90 H0Z'} fill="#72e9be30"/>
      <path d={path} fill="none" stroke="#80edc5" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
    </svg>
    <em style={{left:mid+'%', top:(50-values[Math.round(mid*3.6)]*100/36)+'%'}}/>
  </div>;
}

export default function AnalogPage() {
  const [params,setParams]=useSearchParams();
  const choice=params.get('practice') ?? '';
  const mode=['ear','gain','compress','voice','save'].includes(choice)?choice:'mix';
  const lesson=params.get('from')==='lessons';
  const [question,listen] = useState<Question>();
  const [reduction,setReduction] = useState<number[]>([]);
  const [vocal,setVocal] = useState<AudioBuffer|null>(null);
  const [busy,setBusy] = useState(false);
  const quiz = mode==='ear';
  const names = vocal ? ['Drums','Bass','Vocal'] : bandNames;
  const [strips,setStrips] = useState(() => bandNames.map(() => ({...neutral})));
  const [selected,select] = useState(0);
  const [status,setStatus] = useState<'idle'|'starting'|'playing'|'error'>('idle');
  const engine = useRef<ReturnType<typeof makeLoop> | null>(null);
  const request = useRef(0);
  const [raw,setRaw] = useState<number[]>([]);
  const [peaks,setPeaks] = useState<number[]>([]);
  const strip = strips[selected];
  function change(i:number,patch:Partial<Strip>) {
    select(i);
    setStrips(prev => prev.map((s,j) => i===j ? {...s,...patch} : s));
  }
  function stop() {
    request.current++;
    engine.current?.stop();
    engine.current = null;
    setStatus('idle');
    setPeaks([]);
    setRaw([]);
    setReduction([]);
  }
  useEffect(() => {
    const unregister = soundDeskAudio.registerPauseHandler('analog',stop);
    return () => { unregister(); stop(); };
  },[]);
  useEffect(()=>{
    stop();
    listen(undefined);
  },[quiz]);
  useEffect(() => { engine.current?.update(quiz?flatBand:strips,quiz?question:undefined); },[quiz,strips,status,question]);
  useEffect(() => {
    if (status !== 'playing') return;
    const timer = window.setInterval(() => {
      const samples = engine.current?.peaks() ?? [];
      setRaw(samples);
      setPeaks(last=>samples.map((v,i)=>Math.max(v,(last[i]??-Infinity)-1.5)));
      setReduction(engine.current?.reduction() ?? []);
    },60);
    return () => clearInterval(timer);
  },[status]);
  async function play() {
    const id = ++request.current;
    setStatus('starting');
    try {
      const ctx = await soundDeskAudio.ensureRunning();
      if (request.current !== id) return;
      if (document.hidden) return stop();
      soundDeskAudio.pauseOthers('analog');
      engine.current = makeLoop(ctx,quiz?null:vocal);
      setStatus('playing');
    } catch {
      if (request.current === id) setStatus('error');
    }
  }
  const beforeVoice = useRef<Strip[]|null>(null);
  function loadVoice(buffer:AudioBuffer) {
    stop();
    if(!vocal) beforeVoice.current=strips;
    setVocal(buffer);
    select(2);
    setStrips(strips.map((s,i)=>i===2?{...neutral,solo:true}:{...s,solo:false}));
  }
  function removeVoice() {
    stop();
    setVocal(null);
    if(beforeVoice.current) setStrips(beforeVoice.current);
    beforeVoice.current=null;
  }
  const playing = status==='playing';
  return <main className="page-shell analog">
    <header><h1>Analog mixer</h1>
      {lesson?<Link to="/learn">← Return to lesson</Link>:<Link to="/mixer">Multitrack mixer →</Link>}
    </header>
    <details><summary>First mix · Drag up or down, or use arrow keys</summary>
      <ol>
        <li>Start at low volume. Play the loop and set Gain so peaks stay below 0 dBFS.</li>
        <li>Solo Drums. Boost Mid to +6 dB and sweep from low to high. Listen for the snare to stand out.</li>
        <li>Cut Mid to −6 dB at the same spot. Raise Q to narrow the cut. Toggle Bypass EQ to compare.</li>
        <li>Turn Solo off. Use Pan for position and the fader for the final balance. Double-click a knob to reset it.</li>
      </ol>
    </details>
    {status==='error' && <p role="alert">Audio could not start. Check browser audio permissions and try again.</p>}
    <section className="an-desk">
      <div className="an-practice">
        <select aria-label="Practice mode" value={mode} onChange={e=>{
          const next=e.target.value;
          const search=new URLSearchParams(params);
          search.set('practice',next);
          setParams(search,{replace:true,preventScrollReset:true});
        }}>
          <option value="mix">Free mix</option>
          <option value="ear">Guess the frequency</option>
          <option value="gain">Gain challenge</option>
          <option value="voice">Vocal practice</option>
          <option value="compress">Compressor</option>
          <option value="save">Save &amp; compare</option>
        </select>
        {mode==='mix' && <span>{lesson?'Play the loop, cut Mid by 3 dB and sweep around 300 Hz.':'Choose a practice mode or mix freely.'}</span>}
        {quiz && <EarGame playing={playing} listen={listen}/>}
        {mode==='gain' && <GainDrill playing={playing} name={names[selected]} peak={raw[selected]??-Infinity} gain={strip.gain}/>}
        {mode==='voice' && <VocalInput duration={vocal?.duration} stop={stop} load={loadVoice} busy={setBusy}/>}
        {mode==='compress' && <Compressor s={strip} name={names[selected]} change={patch=>change(selected,patch)} reduction={reduction[selected]??0}/>}
        {mode==='save' && <Snapshots strips={strips} recall={setStrips} vocal={!!vocal}/>}
        {vocal && !quiz && <button disabled={busy} onClick={removeVoice}>Restore band</button>}
      </div>
      <div className="an-monitor">
        <div className="an-tools">
          <button className="an-play" disabled={busy||status==='starting'} onClick={playing?stop:play}>
            {playing?<Square size={14}/>:<Play size={14}/>}{playing?'Stop':status==='starting'?'Loading':'Play loop'}
          </button>
          {quiz?<span>Drums + Bass + Keys</span>:<>
          <strong>Parametric EQ</strong>
          <select aria-label="Focus channel" value={selected} onChange={e=>select(+e.target.value)}>
            {names.map((name,i)=><option key={name} value={i}>{name}</option>)}
          </select>
          <button aria-pressed={strip.bypass} onClick={()=>change(selected,{bypass:!strip.bypass})}>Bypass EQ</button>
          <button aria-label="Reset selected channel" title="Reset selected channel" onClick={()=>change(selected,neutral)}><RotateCcw size={16}/></button>
          </>}
        </div>
        {!quiz && <>
        <Curve strip={strip} rate={soundDeskAudio.peekContext()?.sampleRate ?? 48000}/>
        <div className="an-caption">{strip.bypass?'EQ bypassed':strip.mid===0?'Boost or cut Mid to hear the sweep':(strip.mid>0?'Boost ':'Cut ')+db(strip.mid)+' · Q '+strip.q} <b>{hz(strip.frequency)}</b></div>
        </>}
      </div>
      {!quiz && <div className="an-bank">
        {strips.map((s,i) => {
          const peak = peaks[i] ?? -Infinity;
          const name = names[i];
          return <section key={name} className={'an-strip'+(selected===i?' focused':'')} aria-label={name}
            onFocus={()=>select(i)} onPointerDown={()=>select(i)}>
            <button className="an-name" aria-pressed={selected===i} onClick={()=>select(i)}>0{i+1}　{name}</button>
            <div className="an-controls">
              {controls.map(([key,label,min,max,step,color])=>{
                const v = s[key];
                const text = key==='frequency'?hz(v):key==='pan'?(v===0?'Center':Math.abs(v)+(v<0?' L':' R')):key==='q'?String(v):db(v);
                return <div key={key} className={'an-control an-'+key}>
                  <Dial label={name+' '+label} {...{min,max,step,color,text}} value={v} reset={neutral[key]}
                    logarithmic={key==='frequency'} onChange={value=>change(i,{[key]:value})}/>
                  <div>{label}<output style={{color}}>{text}</output></div>
                  {key==='gain' && <div className="an-meter">
                    <meter aria-label={name+' input peak'} min={-48} max={6} high={-3} optimum={-12} value={Math.max(-48,peak)}/>
                    <output style={{color:peak>=0?'#ff977f':undefined}}>{peak < -48?'—':peak.toFixed(1)} dBFS</output>
                  </div>}
                </div>;
              })}
            </div>
            {s.compress && <button className="an-comp-status" aria-pressed="true" onClick={()=>change(i,{compress:false})}>Compressor on &middot; Bypass</button>}
            <div className="an-buttons">
              <button aria-pressed={s.mute} onClick={()=>change(i,{mute:!s.mute})}>Mute</button>
              <button aria-pressed={s.solo} onClick={()=>change(i,{solo:!s.solo})}>Solo</button>
            </div>
            <label className="an-level">Fader <input aria-label={name+' fader'} type="range" min="-60" max="6" step=".5" value={s.level} aria-valuetext={db(s.level)} onChange={e=>change(i,{level:+e.target.value})}/>{db(s.level)}</label>
          </section>;
        })}
      </div>}
    </section>
  </main>;
}

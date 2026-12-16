import { MixReference } from './MixReference';
import { limits, recallStrips } from '../audio-engine/practice';
import { CloudTracks } from './CloudTracks';
﻿import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Play, Square, RotateCcw, VolumeX, Headphones, AudioLines, AudioWaveform, SlidersVertical, Settings2, ArrowRight } from 'lucide-react';
import { Dial } from '../components/Dial';
import { soundDeskAudio } from '../audio-engine/audioEngine';
import { makeLoop, practiceBuffers, names as bandNames, neutral, response, settings, type Strip } from '../audio-engine/analog';
import { Compressor, EarGame, GainDrill, Snapshots, type Question } from './Practice';
import { SessionLibrary } from './SessionLibrary';
import type { Clip, Kit, MixState } from '../audio-engine/sessions';
import { VocalInput } from './VocalInput';
import '../styles/analog.css';
import '../styles/console.css';
import '../styles/analog-journey.css';

const steps = [
  { mode: 'gain', label: 'Set input gain', detail: 'Leave room for loud peaks', icon: AudioLines },
  { mode: 'mix', label: 'Shape with EQ', detail: 'Hear what each frequency changes', icon: AudioWaveform },
  { mode: 'balance', label: 'Balance with faders', detail: 'Set each track’s place in the mix', icon: SlidersVertical },
] as const;

const tools = [
  ['ear', 'Guess the frequency'],
  ['compress', 'Compressor'],
  ['instrument', 'Load instrument'],
  ['voice', 'Vocal practice'],
  ['save', 'Save & compare'],
] as const;

const flatBand = bandNames.map(()=>neutral);

const controls = [
  ['gain','Gain',-24,24,.5,'#ffb56e'],
  ['high','High · 10 kHz',...limits.high,.5,'#9cceff'],
  ['mid','Mid',...limits.mid,.5,'#80edc5'],
  ['frequency','Sweep',...limits.frequency,1,'#80edc5'],
  ['q','Width · Q',.3,6,.1,'#80edc5'],
  ['low','Low · 100 Hz',...limits.low,.5,'#9cceff'],
  ['pan','Pan',-100,100,1,'#f7d28a'],
] as const;
const db = (n:number) => n === -60 ? '−∞ dB' : (n>0?'+':'')+n+' dB';
const hz = (n:number) => n >= 1000 ? +(n/1000).toFixed(3)+' kHz' : n+' Hz';
const x = (f:number) => 100*Math.log10(f/20)/3;

function Curve({strip,rate}:{strip:Strip; rate:number}) {
  const values = useMemo(() => response(settings(strip),strip.bypass,rate),[strip,rate]);
  const span = Math.max(18,...Array.from(values,Math.abs));
  const path = Array.from(values,(v,i) => (i?'L':'M')+i+' '+(90-v*90/span).toFixed(2)).join(' ');
  const mid = x(strip.frequency);
  return <div className="an-plot" role="img" aria-label={'EQ response. '+(strip.bypass?'Bypassed':'Mid '+db(strip.mid)+' at '+hz(strip.frequency))}>
    <small>dB</small><small>Hz</small>
    {[15,10,5,0,-5,-10,-15].map(v => <span key={v} style={{top:(50-v*50/span)+'%'}}>{v>0?'+':''}{v}</span>)}
    {[20,100,500,2000,10000,20000].map(f => <i key={f} style={{left:x(f)+'%'}}><b>{f>=1000?f/1000+'k':f}</b></i>)}
    <svg viewBox="0 0 360 180" preserveAspectRatio="none" aria-hidden="true">
      <path d={path+' L360 90 H0Z'} fill="#72e9be30"/>
      <path d={path} fill="none" stroke="#80edc5" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
    </svg>
    <em style={{left:mid+'%', top:(50-values[Math.round(mid*3.6)]*50/span)+'%'}}/>
  </div>;
}

export default function AnalogPage() {
  const [params,setParams]=useSearchParams();
  const choice=params.get('practice');
  const lesson=params.get('from')==='lessons';
  const mode=choice && (steps.some(step=>step.mode===choice) || tools.some(([id])=>id===choice)) ? choice
    : lesson || choice ? 'mix' : 'gain';
  const gainStep=mode==='gain';
  const balanceStep=mode==='balance';
  const [showTools,setShowTools]=useState(false);
  const stepNavigation=useRef<HTMLElement>(null);
  const taskHeading=useRef<HTMLHeadingElement>(null);
  const focusTask=useRef(false);

  useEffect(()=>{
    if(focusTask.current) {
      focusTask.current=false;
      taskHeading.current?.focus({preventScroll:true});
      stepNavigation.current?.scrollIntoView({block:'start'});
    }
    if(location.hash==='#instrument-levels') document.getElementById('instrument-levels')?.scrollIntoView();
  },[mode]);
  const [question,listen] = useState<Question>();
  const [reduction,setReduction] = useState<number[]>([]);
  const [clips,setClips]=useState<(Clip|null)[]>([null,null,null]);
  const [kit,setKit]=useState<Kit>('trio');
  const [vocal,setVocal]=useState(false);
  const [sessionVersion,setSessionVersion]=useState(0);
  const [busy,setBusy] = useState(false);
  const quiz = mode==='ear';
  const names=bandNames.map((name,i)=>i===2 && vocal?'Vocal':clips[i]?.name ?? name);
  const [strips,setStrips] = useState(() => bandNames.map(() => ({...neutral})));
  const [hardware,setHardware]=useState(true);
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
      const buffers=await practiceBuffers(ctx,kit,clips);
      if(request.current!==id) return;
      if(document.hidden) return stop();
      engine.current = makeLoop(ctx,buffers);
      setStatus('playing');
    } catch {
      if (request.current === id) setStatus('error');
    }
  }
  const beforeVoice=useRef<{strips:Strip[];clip:Clip|null}|null>(null);
  function replaceClip(i:number,clip:Clip|null) {
    stop();
    setClips(prev=>prev.map((c,index)=>i===index?clip:c));
  }
  function loadInstrument(clip:Clip) {
    replaceClip(selected,clip);
    if(selected===2){setVocal(false);beforeVoice.current=null;}
  }
  function loadVoice(clip:Clip) {
    if(!vocal) beforeVoice.current={strips,clip:clips[2]};
    replaceClip(2,clip);
    setVocal(true);
    select(2);
    setStrips(strips.map((s,i)=>i===2?{...neutral,solo:true}:{...s,solo:false}));
  }
  function removeVoice() {
    replaceClip(2,beforeVoice.current?.clip??null);
    setVocal(false);
    setStrips(beforeVoice.current?.strips??strips.map(s=>({...s,solo:false})));
    beforeVoice.current=null;
  }
  function openStep(next:string) {
    if(mode===next) return;
    focusTask.current=true;
    setShowTools(false);
    practice(next);
  }
  function practice(next:string) {
    const search=new URLSearchParams(params);
    search.set('practice',next);
    setParams(search,{replace:true,preventScrollReset:true});
  }
  function restore(state:MixState) {
    stop();
    beforeVoice.current=null;
    setClips(state.clips);
    setVocal(state.vocal);
    setKit(state.kit);
    setStrips(recallStrips(state.strips));
    select(state.selected);
    listen(undefined);
    setSessionVersion(n=>n+1);
    practice(state.mode);
  }
  const playing = status==='playing';
  return <main className="page-shell analog">
    <header className="an-journey-header">
      <div><h1>Analog mixer</h1><p>Set the input level, shape the sound, then balance the tracks.</p></div>
      {lesson && <Link to="/learn">Return to lesson</Link>}
    </header>
    <nav ref={stepNavigation} className="an-steps" aria-label="Mixing steps">
      <ol>{steps.map(({mode:id,label,detail,icon:Icon},index)=><li key={id}>
        <button type="button" aria-current={mode===id?'step':undefined} disabled={busy} onClick={()=>openStep(id)}>
          <Icon aria-hidden="true" size={20}/>
          <span><strong>{index+1}. {label}</strong><small>{detail}</small></span>
        </button>
      </li>)}</ol>
    </nav>
    {status==='error' && <p role="alert">Could not play these tracks. Check your connection or choose Synth band.</p>}
    <section className="an-desk">
      <div className="an-practice an-toolbar">
        <span className="an-source">{clips.some(Boolean)?'Custom tracks':kit==='trio'?'Upright trio · 88 BPM':'Synth band · 88 BPM'}</span>
        <button type="button" aria-expanded={showTools} aria-controls="analog-tools" onClick={()=>setShowTools(value=>!value)}>
          <Settings2 size={15} aria-hidden="true"/> Tools
        </button>
        <SessionLibrary disabled={busy} mix={{kit,mode,selected,strips,clips,vocal}} stop={stop} restore={restore}/>
        <div className="an-tool-settings" id="analog-tools" hidden={!showTools}>
          <label>Practice band
            <select value={kit} disabled={busy} onChange={e=>{stop();setKit(e.target.value as Kit);}}>
              <option value="trio">Upright trio · Recorded</option>
              <option value="synth">Synth band · Generated</option>
            </select>
          </label>
          <label>Mixer layout
            <select value={hardware?'console':'guided'} onChange={e=>setHardware(e.target.value==='console')}>
              <option value="console">Hardware console</option>
              <option value="guided">Compact controls</option>
            </select>
          </label>
          <div className="an-tool-options" aria-label="More exercises and tools" role="group">
            {tools.map(([id,label])=><button key={id} type="button" disabled={busy} aria-pressed={mode===id}
              onClick={()=>openStep(id)}>{label}</button>)}
            <a href="/assets/practice/CREDITS.txt" target="_blank" rel="noreferrer">Recording credits</a>
          </div>
        </div>
      </div>
      <div className={gainStep?"an-monitor gain-monitor":"an-monitor an-work-area"}>
        <div className="an-task">
          <h2 ref={taskHeading} tabIndex={-1}>{steps.find(step=>step.mode===mode)?.label ?? tools.find(([id])=>id===mode)?.[1]}</h2>
          {gainStep && <p>Play the loop, turn Gain, then check the loudest peak. Aim for −12 to −6 dBFS.</p>}
          {mode==='mix' && <p>{lesson?'Play the loop, cut Mid by 3 dB and sweep around 300 Hz.':'Play the loop. Turn Mid to boost or cut, then move Sweep to hear which frequencies change. Use Bypass EQ to compare.'}</p>}
          {balanceStep && <p>Play the loop. Move each fader to set that instrument’s volume in the mix.</p>}
        </div>
        <div className="an-tools">
          <button className="an-play" disabled={busy||status==='starting'} onClick={playing?stop:play}>
            {playing?<Square size={14}/>:<Play size={14}/>}{playing?'Stop':status==='starting'?'Loading':'Play loop'}
          </button>
          {quiz ? <span>{names.join(' + ')}</span> : !balanceStep && mode!=='instrument' && <>
          <div className="an-focus" role="group" aria-label="Focus channel">
            {names.map((name,i)=><button key={i} type="button" disabled={busy} title={name}
              aria-pressed={selected===i} onClick={()=>select(i)}>{name}</button>)}
          </div>
          {!gainStep && <button aria-pressed={strip.bypass} onClick={()=>change(selected,{bypass:!strip.bypass})}>Bypass EQ</button>}
          <button aria-label={gainStep?"Reset gain":"Reset selected channel"} title={gainStep?"Reset gain":"Reset selected channel"} onClick={()=>change(selected,gainStep?{gain:neutral.gain}:neutral)}><RotateCcw size={16}/></button>
          </>}
        </div>

        {!gainStep && mode!=='mix' && !balanceStep && <div className="an-practice an-exercise">
        {mode==='instrument' && <>
          <select aria-label="Replace channel" disabled={busy} value={selected} onChange={e=>select(+e.target.value)}>
            {names.map((name,i)=><option key={i} value={i}>{i+1} · {name}</option>)}
          </select>
          <VocalInput key={selected} channel={selected} busy={setBusy} stop={stop} load={loadInstrument}/>
          <CloudTracks load={loadInstrument} stop={stop} busy={setBusy}/>
          {clips[selected] && !(selected===2&&vocal) && <button disabled={busy} onClick={()=>replaceClip(selected,null)}>Restore {bandNames[selected]}</button>}
        </>}
        {quiz && <EarGame key={sessionVersion} playing={playing} listen={listen}/>}
        {mode==='voice' && <VocalInput duration={vocal?clips[2]?.buffer.duration:undefined} stop={stop} load={loadVoice} busy={setBusy}/>}
        {mode==='compress' && <Compressor s={strip} name={names[selected]} change={patch=>change(selected,patch)} reduction={reduction[selected]??0}/>}
        {mode==='save' && <Snapshots strips={strips} recall={mix=>setStrips(recallStrips(mix))} vocal={!!vocal}/>}
        {vocal && !quiz && <button disabled={busy} onClick={removeVoice}>Restore band</button>}
        </div>}
        {vocal && (gainStep || mode==='mix' || balanceStep) && <button disabled={busy} onClick={removeVoice}>Restore band</button>}
        {gainStep ? <GainDrill key={selected+'-'+sessionVersion} playing={playing} name={names[selected]}
          peak={raw[selected]??-Infinity} gain={strip.gain} setGain={gain=>change(selected,{gain})}/>
        : !quiz && !balanceStep && <>
        <Curve strip={strip} rate={soundDeskAudio.peekContext()?.sampleRate ?? 48000}/>
        <div className="an-caption">{strip.bypass?'EQ bypassed':strip.mid===0?'Boost or cut Mid to hear the sweep':(strip.mid>0?'Boost ':'Cut ')+db(strip.mid)+' · Q '+strip.q} <b>{hz(strip.frequency)}</b></div>
        </>}
      </div>
      {balanceStep && <div className="an-balance">
        {strips.map((s,i)=><label key={i}>
          <span>{names[i]}</span>
          <input aria-label={names[i]+' fader'} type="range" min="-60" max="6" step=".5"
            disabled={busy} value={s.level} aria-valuetext={db(s.level)}
            onChange={e=>change(i,{level:+e.target.value})}/>
          <output>{db(s.level)}</output>
        </label>)}
      </div>}
      {!quiz && !gainStep && !balanceStep && <div className={hardware?"an-bank hardware":"an-bank"}>
        {strips.map((s,i) => {
          const peak = peaks[i] ?? -Infinity;
          const name = names[i];
          return <section key={i} className={'an-strip'+(selected===i?' focused':'')} aria-label={name}
            inert={busy} onFocus={()=>select(i)} onPointerDown={()=>select(i)}>
            <button className="an-name" aria-pressed={selected===i} onClick={()=>select(i)}>0{i+1}　{name}</button>
            {hardware && <div className="jack" aria-hidden="true"><i/>MIC / LINE</div>}
            <div className="an-controls">
              {controls.map(([key,label,min,max,step,color])=>{
                const v = s[key];
                const text = key==='frequency'?hz(v):key==='pan'?(v===0?'Center':Math.abs(v)+(v<0?' L':' R')):key==='q'?String(v):db(v);
                return <div key={key} className={'an-control an-'+key}>
                  <div className="an-dial-wrap">
                  <Dial label={name+' '+label} {...{min,max,step,color,text}} value={v} reset={neutral[key]}
                    logarithmic={key==='frequency'} onChange={value=>change(i,{[key]:value})}/>
                  {hardware && (key==='frequency' || key==='high' || key==='low' || key==='mid') &&
                    <span className="an-legends" aria-hidden="true">
                      {key==='frequency' ? <><i>250</i><i>5k</i><i>1k</i><i>2.5k</i></> : <><i>−15</i><i>+15</i></>}
                    </span>}
                  </div>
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
              <button aria-pressed={s.mute} onClick={()=>change(i,{mute:!s.mute})}><VolumeX size={14} aria-hidden="true"/>Mute</button>
              <button aria-pressed={s.solo} onClick={()=>change(i,{solo:!s.solo})}><Headphones size={14} aria-hidden="true"/>Solo</button>
            </div>
            <label className="an-level">Fader
              {hardware && <span className="scale" aria-hidden="true">{[6,0,-6,-12,-18,-24,-30,-36,-42,-48,-54,-60].map(n=><i key={n}>{n===-60?'−∞':n>0?'+'+n:n}</i>)}</span>}
              <input aria-label={name+' fader'} type="range" min="-60" max="6" step=".5" value={s.level} aria-valuetext={db(s.level)} onChange={e=>change(i,{level:+e.target.value})}/>{db(s.level)}</label>
          </section>;
        })}
      </div>}
      {gainStep && <div className="an-next">
        <p>Once the peaks are in range, use EQ to shape the sound.</p>
        <button type="button" disabled={busy} onClick={()=>openStep('mix')}>Next · Shape with EQ <ArrowRight size={15}/></button>
      </div>}
      {mode==='mix' && <div className="an-next">
        <p>Once you like the tone, use the faders to balance the tracks.</p>
        <button type="button" disabled={busy} onClick={()=>openStep('balance')}>Next · Balance with faders <ArrowRight size={15}/></button>
      </div>}
      {balanceStep && <div className="an-next">
        <a href="#instrument-levels">See example instrument levels</a>
        <Link to={lesson?'/learn':'/mixer'}>{lesson?'Return to lesson':'Try the multitrack mixer'} <ArrowRight size={15}/></Link>
      </div>}
    </section>
    {gainStep && <aside className="an-soundcheck">
      <strong>At a live soundcheck</strong>
      <p>Ask for the loudest part. Watch the channel’s PFL (pre-fader listen) or input meter while setting gain. Leave headroom for a louder performance.</p>
      <Link to="/measure">Measure a connected input <ArrowRight size={14}/></Link>
    </aside>}
    {balanceStep && <MixReference/>}
  </main>;
}

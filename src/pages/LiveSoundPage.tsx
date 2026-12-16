import { useEffect, useState } from 'react';
import { Activity, AudioLines, ChevronRight, CircleDot, Clock, Crosshair, Headphones, Map, Mic, NotebookText, Radio, Settings2, Shield, SlidersHorizontal, Square, Waves } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Spectrum } from '../components/live/Spectrum';
import { Alignment } from '../components/live/Alignment';
import { FillDelay, Limiter, SubMap } from '../components/live/SystemTools';
import { RoomDecay } from '../components/live/RoomDecay';
import { PinkNoise } from '../components/live/PinkNoise';
import { ShowLog } from '../components/live/ShowLog';
import { useMeasurement, type Measurement } from '../audio/useMeasurement';
import { displayDb, duration, energyDb, peakDb } from '../audio/showLog';
import { measureTools, type MeasureTool } from '../data/tuningGuide';
import '../styles/live-sound.css';

const tabs = [
  {id:'monitor',label:'Monitor',icon:Activity}, {id:'alignment',label:'System alignment',icon:SlidersHorizontal},
  {id:'map',label:'Sub map',icon:Map}, {id:'fill',label:'Fill delay',icon:Clock},
  {id:'impulse',label:'Room decay',icon:Waves}, {id:'limiter',label:'Speaker limiter',icon:Shield},
  {id:'log',label:'Show log',icon:NotebookText}
] as const satisfies readonly { id: MeasureTool; label: string; icon: typeof Activity }[];
function Meters({desk, onCalibrate}: {desk:Measurement; onCalibrate:()=>void}) {
  const [peaks,setPeaks]=useState(false), block=desk.meter, unit=desk.offset===null?'dBFS':'dB SPL';
  const recent=desk.status==='live' && desk.inputPeak ? peakDb(desk.inputPeak) : null;
  const meterStatus = block?.clipped ? 'Input clipped' : block && desk.status !== 'live' ? 'Last reading' : 'Amplitude';
  return <section id="level-meter" className="lc-panel lc-meters"><div className="lc-panel-head"><div><span className="lc-kicker"><AudioLines size={13}/> {meterStatus}</span><h2>Level meter</h2></div><div className="lc-segment">{['Leq','Peak'].map((v,i)=><button key={v} aria-pressed={peaks===!!i} onClick={()=>setPeaks(!!i)}>{v}</button>)}</div></div>
    {['A','C','Z'].map((weight,i)=>{
      const relative=block ? peaks ? peakDb(block.peaks[i]) : energyDb(block.energy[i],block.samples) : NaN;
      const db=relative+(desk.offset || 0), fraction=Number.isFinite(relative)?Math.max(0, Math.min(1,(relative+72)/72)):0;
      return <div className="lc-meter-row" key={weight}><div className="lc-meter-label"><span>L{weight}{peaks?'peak':'eq'}</span><small>{['A-weighted','C-weighted','Unweighted'][i]}</small></div><div className="lc-meter-value"><strong>{displayDb(db)}</strong><span>{unit}</span></div>
      <div className={'lc-meter-track meter-'+i}><i style={{width:`${fraction*100}%`}}/></div></div>;
    })}
    <div className="lc-input-peak">
      <div>Input peak <b>{recent===null?'—':recent.toFixed(1)} dBFS</b></div>
      <div className="gain-led" aria-hidden="true"><i style={{left:(recent===null?0:Math.min(100,Math.max(0,(recent+30)*100/30)))+'%'}}/></div>
      <small>{recent===null?'Waiting for signal':recent>=0?'Full scale reached':(-recent).toFixed(1)+' dB headroom · last ¼ s'}</small>
      <Link to="/analog?practice=gain">Practice input gain →</Link>
    </div>
    <button className="lc-cal-link" onClick={onCalibrate}><Crosshair size={13}/>{desk.offset===null?'Calibrate SPL':'SPL calibrated'}<ChevronRight size={13}/></button>
  </section>;
}
function Calibration({desk}:{desk:Measurement}) {
  const [value,setValue]=useState('94'), [message,setMessage]=useState('');
  return <section id="lc-calibration" className="lc-panel lc-pad"><div className="lc-panel-head"><div><span className="lc-kicker"><Crosshair size={13}/> Input reference</span><h2>SPL calibration</h2></div></div>
    <p>Apply a steady 1 kHz calibrator or match a reference meter’s Z-weighted level. Keep the same microphone, preamp gain and input processing throughout the show.</p>
    <div className="lc-actions lc-form"><label className="lc-field">Reference level (dB SPL)<input type="number" min="40" max="140" step=".1" value={value} onChange={e=>setValue(e.target.value)}/></label>
    <button className="lc-btn" disabled={desk.status!=='live' || desk.recording} onClick={()=>{try{desk.calibrate(+value);setMessage('Calibration applied. The integration period has restarted.');}catch(e){setMessage((e as Error).message);}}}>Set reference</button></div>
    <p className="lc-note" role="status">{message || (desk.recording?'Finish the show before recalibrating.':desk.status==='live'?'Calibration applies to this input connection.':'Connect an input to calibrate.')}</p></section>;
}
export function LiveSoundPage() {
  const desk=useMeasurement(), [device,setDevice]=useState(''),[setup,setSetup]=useState(false),[cal,setCal]=useState(false);
  const [params] = useSearchParams();
  const lab=params.get('mode')==='beginner' && params.get('tool')==='alignment';
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const tab = measureTools.find(tool => tool === params.get('tool')) ?? 'monitor';
  function setTab(tool: MeasureTool) {
    if (tool === tab) return;
    const next = new URLSearchParams(params);
    next.delete('mode');
    if (tool === 'monitor') next.delete('tool');
    else next.set('tool', tool);
    navigate({ pathname, search: next.toString() });
  }
  useEffect(() => {
    if (!hash) return;
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [hash, tab]);
  const live=desk.status==='live', starting=desk.status==='starting';
  function openCalibration() {
    setCal(true); requestAnimationFrame(()=>document.getElementById('lc-calibration')?.scrollIntoView({block:'center',behavior:'smooth'}));
  }
  return <main className="lc"><div className="lc-shell">
    <header className="lc-hero">
      <h1>{lab?'Room tuning':'Live measurements'}</h1>
      <div className="lc-hero-actions">
        <Link to="/tuning-guide" className="lc-btn">Tuning guide</Link>
        {(!lab || live || starting) && <><button className="lc-btn lc-primary" onClick={()=>{if(live || starting)desk.stop();else void desk.start(device);}}>{live || starting?<Square size={15}/>:<Mic size={16}/>} {live?'Disconnect':starting?'Cancel connection':'Connect input'}</button>
    <button className="lc-btn lc-setup" aria-expanded={setup} aria-label="Input settings" title="Input settings" onClick={()=>setSetup(!setup)}><Settings2 size={17}/></button></>}
      </div>
    </header>
    {setup && (!lab || live) && <section className="lc-settings lc-panel"><label className="lc-field">Audio input<select value={device} disabled={live||starting} onChange={e=>setDevice(e.target.value)}><option value="">System default microphone</option>{desk.devices.filter(d=>d.deviceId && d.deviceId!=='default').map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||`Input ${i+1}`}</option>)}</select></label><p>Mono uses channel one. Stereo uses left for the reference and right for the measurement. Disconnect to change devices.</p></section>}
    {desk.warning && <p role="alert" className="lc-alert">{desk.warning}</p>}
    <div hidden={lab} className="lc-tabs" role="group" aria-label="Console tools">{tabs.slice(0,2).map(t=><button key={t.id} className={t.id===tab?'active':''} aria-pressed={t.id===tab} onClick={()=>setTab(t.id)}><t.icon size={16}/>{t.label}{t.id==='log'&&desk.recording&&<i/>}</button>)}
      <select className="lc-compact-tools" aria-label="Measurement tool" value={tab} onChange={e=>setTab(e.target.value as MeasureTool)}>
        {tabs.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      <select aria-label="More measurement tools" value={tab==='monitor'||tab==='alignment'?'':tab}
        onChange={e=>setTab(e.target.value as MeasureTool)}>
        <option disabled value="">More tools</option>
        {tabs.slice(2).map(t=><option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
    </div>
    <div className="lc-status" hidden={lab&&!live&&!starting}><span className={'lc-badge '+(live?'live':'')}><i/>{live?'Input live':starting?'Connecting':'Input offline'}</span>
    <span className="lc-input-name">{desk.input?.name || 'No input connected'}</span><span className="lc-status-end">{desk.recording?'● Logging show':desk.input ? `${desk.input.context.sampleRate/1000} kHz` : 'Local audio processing'}</span></div>
    <div hidden={tab!=='monitor'}><div className="lc-monitor-grid"><Spectrum desk={desk}/><Meters desk={desk} onCalibrate={openCalibration}/></div>
    {cal && <Calibration desk={desk}/>}
    <div className="lc-two lc-lower"><section className="lc-panel lc-pad"><span className="lc-kicker"><Radio size={13}/> Ring detection</span><h2>Feedback finder</h2>
    <strong className="lc-result">{desk.ring ? `${Math.round(desk.ring.hz)} Hz · try −${desk.ring.cut} dB, Q ${desk.ring.q}` : live?'Listening for a sustained ring':'Waiting for input'}</strong><p>{desk.ring?`Tone is ${desk.ring.prominence.toFixed(1)} dB above nearby bins. Confirm by ear, try the cut on the affected bus and remeasure.`:'Flags narrow tones that persist for a second and suggests a starting cut for the mixing board.'}</p></section>
    <section className="lc-panel lc-pad"><span className="lc-kicker"><Headphones size={13}/> Session</span><h2>Show monitoring</h2>
    <strong className="lc-result">{desk.recording ? duration(desk.shows[0].samples/desk.shows[0].rate)+' recorded' : 'Show log ready'}</strong><p>Track A, C and Z levels through the set and print a single-page summary.</p><button className="lc-text-btn" onClick={()=>setTab('log')}>Open show log <ChevronRight size={14}/></button></section></div><div className="lc-lower"><PinkNoise/></div></div>
    <div hidden={tab!=='alignment'}><Alignment desk={desk} active={tab==='alignment'}/></div>
    <div hidden={tab!=='map'}><SubMap/></div><div hidden={tab!=='fill'}><FillDelay/></div>
    <div hidden={tab!=='impulse'}><RoomDecay/></div><div hidden={tab!=='limiter'}><Limiter/></div><div hidden={tab!=='log'}><ShowLog desk={desk}/></div>
    <details className="lc-method"><summary><CircleDot size={14}/> Measurement notes &amp; references</summary><p>RTA and SPL metering are free and run in this browser without an account. The meter integrates weighted sample energy from connection or calibration and holds sample peaks. Browser and microphone response affect accuracy. Use a verified measurement chain for formal sound-level surveys.</p>
    <div className="lc-method-links"><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4331191/">A/C weighting filters ↗</a><a href="https://www.roomeqwizard.com/help/help_en-GB/html/graph_allspl.html">REW phase alignment ↗</a><a href="https://www.nti-audio.com/Portals/0/data/en/XL2-Specifications.pdf">NTi meter quantities ↗</a><a href="https://www.shure.com/en-GB/insights/how-to-control-feedback-in-a-sound-system">Shure ring-out guide ↗</a></div></details>
    <div className="lc-bottom-mark"><Waves size={14}/> SoundDesk <span>Live instruments</span></div>
  </div></main>;
}


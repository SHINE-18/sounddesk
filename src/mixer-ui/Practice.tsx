import { useEffect, useState } from 'react';
import { choices, compressedLevel, gainResult, limits, newQuestion, validMix, type Strip } from '../audio-engine/practice';
import { Dial } from '../components/Dial';

export type Question = ReturnType<typeof newQuestion>;
export function EarGame({playing,listen}:{playing:boolean;listen:(value?:Question)=>void}) {
  const [target,setTarget]=useState(newQuestion);
  const [reference,setReference]=useState(true);
  const [answer,setAnswer]=useState('');
  const [score,setScore]=useState([0,0]);
  const [heard,setHeard]=useState(false);
  const [direction,setDirection]=useState(1);
  function compare(original:boolean) {
    setReference(original);
    listen(original?undefined:target);
    if(!original) setHeard(true);
  }
  return <>
    <p>Play the loop. Compare the flat band mix with one hidden EQ change. Score {score.join(' / ')}</p>
    <button disabled={!playing} aria-pressed={reference} onClick={()=>compare(true)}>Original</button>
    <button disabled={!playing} aria-pressed={!reference} onClick={()=>compare(false)}>Mystery EQ</button>
    <select aria-label="Guess boost or cut" value={direction} onChange={e=>setDirection(+e.target.value)}>
      <option value="1">Boost</option><option value="-1">Cut</option>
    </select>
    {choices.map(f=><button key={f} disabled={!heard||!!answer||!playing} onClick={()=>{
      const correct=f===target.frequency && direction===Math.sign(target.gain);
      setScore(([wins,total])=>[wins+Number(correct),total+1]);
      setAnswer((correct?'Correct! ':'Answer · ')+(target.gain>0?'Boost':'Cut')+' at '+target.frequency+' Hz');
    }}>{f} Hz</button>)}
    {answer && <><strong role="status">{answer}</strong><button onClick={()=>{
      compare(true);setTarget(newQuestion());setHeard(false);setAnswer('');
    }}>Next round</button></>}
  </>;
}

export function GainDrill({playing,peak,gain,name,setGain}:{setGain:(n:number)=>void;playing:boolean;peak:number;gain:number;name:string}) {
  const [checked,setChecked]=useState(false);
  const [sampling,setSampling]=useState(false);
  const [max,setMax]=useState(-Infinity);
  useEffect(()=>{setChecked(false);setSampling(false);},[gain,playing,name]);
  useEffect(()=>{if(sampling)setMax(m=>Math.max(m,peak));},[peak,sampling]);
  useEffect(()=>{
    if(!sampling)return;
    const timer=window.setTimeout(()=>setSampling(false),2000);
    return ()=>clearTimeout(timer);
  },[sampling]);
  const reading=checked ? max : peak;
  const valid=playing && Number.isFinite(reading);
  const pct=(n:number)=>Math.min(100,Math.max(0,(30+n)*100/30));
  const signal=playing && Number.isFinite(peak);
  const state=!valid?'idle':reading>=0?'clip':reading>-6?'hot':reading>=-12?'good':'low';
  return <div className="gain-lab">
    <div className="gain-read">
      <span>{name} · {checked?(sampling?'Measuring':'Held peak'):'Input peak'}</span>
      <b data-state={state}>{valid?reading.toFixed(1):'—'} dBFS</b>
    </div>
    <div className="gain-rack">
      <div className="gain-trim">
        <Dial cap="white" label={name+' input trim'} value={gain} text={gain+' dB'}
          reset={0} min={-24} max={24} step={.5} onChange={setGain}/>
        <span>Gain {gain>0?'+':''}{gain} dB</span>
      </div>
      <div className="gain-scale" role="meter" aria-label="Input peak before EQ" aria-valuemin={-30}
        aria-valuemax={0} aria-valuenow={signal?Math.min(0,Math.max(-30,peak)):-30}
        aria-valuetext={signal?peak.toFixed(1)+' dBFS':'No signal'}>
        <div className="gain-led"><i style={{left:(signal?pct(peak):0)+'%'}}/></div>
        {checked && valid && <em className="peak-mark" style={{left:pct(max)+'%'}}/>}
        {[-30,-24,-18,-12,-6,0].map(db=><span key={db} style={{left:pct(db)+'%'}}>{db}</span>)}
        <b>Target</b>
      </div>
    </div>
    <div className="gain-check">
      <button disabled={!playing||sampling} onClick={()=>{setMax(peak);setChecked(true);setSampling(true);}}>
        {sampling?'Measuring…':'Check gain'}
      </button>
      <span role="status">{!playing?'Play the loop, then turn Gain.':sampling?'Listening for the loudest peak over 2 seconds…':
        checked?(valid?gainResult(max):'No signal. Try again.'):'Aim for peaks between −12 and −6 dBFS.'}</span>
      {valid && <b>{reading>=0?'At or above full scale':(-reading).toFixed(1)+' dB headroom'}</b>}
    </div>
  </div>;
}

export function Compressor({s,change,reduction,name}:{s:Strip;change:(patch:Partial<Strip>)=>void;reduction:number;name:string}) {
  const ratio=s.compress?s.ratio:1;
  const y=(n:number)=>-compressedLevel(n,s.threshold,ratio);
  return <>
    <button aria-pressed={s.compress} onClick={()=>change({compress:!s.compress})}>{name} · Compressor {s.compress?'on':'off'}</button>
    <div className="an-compression">
      <svg viewBox="-2 -2 64 64" role="img" aria-label="Input versus output level">
        <path d="M0 0V60H60 M0 60L60 0" stroke="#728780" fill="none" strokeWidth=".6"/>
        <path d={'M0 60 L'+(60+s.threshold)+' '+y(s.threshold)+' L60 '+y(0)} stroke="#80edc5" fill="none" strokeWidth="1.5"/>
        <circle cx={60+s.threshold} cy={-s.threshold} r="2" fill="#ffb56e"/>
      </svg>
      <div>Reduction<output>{s.compress?reduction.toFixed(1):'0.0'} dB</output>
        <meter aria-label="Gain reduction" value={s.compress?reduction:0} min={0} max={24}/>
      </div>
    </div>
    {(['threshold','ratio','attack','release'] as const).map(k=>{
      const [min,max]=limits[k];
      const text=s[k]+(k==='threshold'?' dB':k==='ratio'?':1':' ms');
      return <div key={k} className="an-control">
        <Dial cap="amber" min={min} max={max} step={1} value={s[k]} color="#ffb56e" text={text} label={name+' '+k}
          onChange={v=>change({[k]:v,compress:true})}/>
        <div>{k}<output>{text}</output></div>
      </div>;
    })}
    <p>Lower Threshold to catch more peaks. Attack controls how fast gain drops. Release controls recovery.</p>
  </>;
}

export function Snapshots({strips,recall,vocal}:{strips:Strip[];recall:(mix:Strip[])=>void;vocal:boolean}) {
  const key='sounddesk.analog.v1.'+(vocal?'voice':'band');
  const [message,setMessage]=useState('');
  function slot(id:string,write:boolean){
    try{
      if(write){
        localStorage.setItem(key+id,JSON.stringify(strips));
        setMessage('Saved mix '+id);
      } else {
        const parsed=JSON.parse(localStorage.getItem(key+id)??'null');
        if(!validMix(parsed)){setMessage('Save mix '+id+' first.');return;}
        recall(parsed);
        setMessage('Listening to mix '+id);
      }
    } catch {setMessage('Could not access this browser’s saved settings.');}
  }
  return <>
    <p>Save two versions of your {vocal?'vocal':'band'} mix, then switch while playing. A/B saves settings only. Use Sessions to keep recordings.</p>
    {['A','B'].map(id=><button key={id} onClick={()=>slot(id,true)}>Save {id}</button>)}
    {['A','B'].map(id=><button key={id} onClick={()=>slot(id,false)}>Recall {id}</button>)}
    <strong role="status">{message}</strong>
  </>;
}

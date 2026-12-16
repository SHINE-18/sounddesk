import type { RoomTarget } from '../../audio/roomTarget';
import { Link } from 'react-router-dom';
﻿import { memo, useState } from 'react';
import { Dial } from '../Dial';
import { initialSetup, venues, virtualResponse, type Setup } from '../../audio/virtualTuning';
import type { EqFilter } from '../../audio/systemAnalysis';
import { ResponsePlot } from './ResponsePlot';

export const flatBand = {hz:250,gain:0,q:2};
export function BandControls({band,set}:{band:EqFilter;set:(next:EqFilter)=>void}) {
  return <div className="lc-band">
    {([['hz','Frequency',30,16000,1,' Hz'],['gain','EQ gain',-12,12,.5,' dB'],['q','Q',.3,10,.1,'']] as const).map(([key,label,min,max,step,unit])=>{
      const text=band[key]+unit;
      return <div key={key}>
        <Dial cap="blue" {...{label,min,max,step,text}} logarithmic={key==='hz'} color="#23775d"
          value={band[key]} reset={flatBand[key]} onChange={v=>set({...band,[key]:v})}/>
        <span>{label}<b>{text}</b></span>
      </div>;
    })}
    <button className="lc-btn" onClick={()=>set(flatBand)}>Reset EQ</button>
  </div>;
}

const steps = ['Gain','Polarity','Delay','Crossover','EQ','Verify'];
const fieldTips = [
  'Check input levels in Monitor. Keep peaks below clipping, then measure each speaker separately without changing mic gain.',
  'Compare phase where both speakers overlap. Check the polarity suggestion in Auto Phase.',
  'Use arrival times from the same reference. Delay the earlier speaker, then capture again.',
  'Review Auto Crossover. Compare the proposed overlap at several listening positions.',
  'Select the speaker in Auto EQ. Preview small cuts and check the predicted response before changing the console.',
  'Save the original trace, apply your settings on the console and capture again. Compare the dashed baseline at the same seat.'
];
export function Guide({tips=fieldTips}:{tips?:string[]}) {
  const [step,setStep]=useState(0);
  return <div className="lc-guide">
    <div className="lc-actions">
      <select aria-label="Tuning step" value={step} onChange={e=>setStep(+e.target.value)}>
        {steps.map((name,i)=><option key={name} value={i}>{i+1} / 6 · {name}</option>)}
      </select>
      <button className="lc-btn" disabled={!step} onClick={()=>setStep(step-1)}>Back</button>
      <button className="lc-btn" onClick={()=>setStep((step+1)%steps.length)}>{step===5?'Restart':'Next'}</button>
    </div>
    <p aria-live="polite">{tips[step]}</p>
  </div>;
}

export const TuningLab = memo(function TuningLab({target,changeTarget}:{target:RoomTarget;changeTarget:(target:RoomTarget)=>void}) {
  const [reset,setReset]=useState(0);
  const [s,set]=useState(initialSetup);
  const [band,setBand]=useState(flatBand);
  const room=venues[s.venue];
  const result=virtualResponse(s,band,target);
  const shift=result.offset;
  const tips=[
    'Match the overall level first. Compare the blue line with the dashed target near 1 kHz.',
    'Invert the sub and watch the crossover region. Compare both positions, then return to normal polarity.',
    Math.abs(shift)<.05?'The direct paths match. Keep delay at zero.':
      'Try delaying the '+(shift>0?'sub':'main')+' by '+Math.abs(shift).toFixed(1)+' ms to align direct arrivals.',
    'Move the crossover between 60 and 120 Hz. Watch how much each speaker contributes near the overlap.',
    'The example speaker has a peak around '+room.peak+' Hz. Try a 4 dB cut there and narrow it with Q.',
    'Move the mic a few metres. Check whether the predicted error stays lower than the original at other seats.'
  ];
  function slider(key:Exclude<keyof Setup,'venue'|'invert'>,label:string,min:number,max:number,step:number,unit:string,scale=1) {
    return <label key={key} className="lc-slider">
      <span>{label}<b>{+(s[key]*scale).toFixed(1)}{unit}</b></span>
      <input aria-label={label} type="range" {...{min,max,step}} value={s[key]} onChange={e=>set({...s,[key]:+e.target.value})}/>
    </label>;
  }
  return <section className="lc-panel lc-pad">
    <div className="lc-panel-head">
      <div><span className="lc-kicker">Simulation · No microphone needed</span><h2>Virtual tuning lab</h2></div>
      <button className="lc-btn" onClick={()=>{changeTarget(0);set(initialSetup);setBand(flatBand);setReset(n=>n+1);}}>Reset lab</button>
    </div>
    <Guide key={reset} tips={tips}/>
    <div className="lc-lab-grid">
      <div>
        <label className="lc-field">Venue · {room.width} × {room.depth} m
          <select aria-label="Venue" value={s.venue} onChange={e=>set({...s,venue:e.target.value as Setup['venue']})}>
            {Object.keys(venues).map(name=><option key={name}>{name}</option>)}
          </select>
        </label>
        <svg className="lc-floor" viewBox="0 0 300 178" role="img" aria-label="Top view of speaker paths to the mic">
          <rect x="0" width="300" height="38" fill="#304a41"/>
          <text x="150" y="13">STAGE</text>
          {Array.from({length:6},(_,i)=><path key={i} d={'M12 '+(50+i*22)+'h276'} stroke="#3b554c" strokeDasharray="5 7"/>)}
          {([['Main',s.mainX,'#8ee8d0'],['Sub',s.subX,'#ffd56e']] as const).map(([name,x,color],i)=>
            <g key={name}>
              <line x1={x*3} y1="28" x2={s.micX*3} y2={s.micY*1.5+28} stroke={color} strokeWidth="1.6"/>
              <rect x={x*3-6} y="22" width="12" height="12" fill={color}/>
              <text x={x*3+(i?24:-24)} y="32">{name}</text>
            </g>)}
          <circle cx={s.micX*3} cy={s.micY*1.5+28} r="6" fill="#79baff"/>
          <text x={s.micX*3} y={s.micY*1.5+16}>Mic</text>
        </svg>
        <small>Main {result.main.toFixed(1)} m · Sub {result.sub.toFixed(1)} m to mic</small>
        {slider('mainX','Main position',12,88,1,' m',room.width/100)}
        {slider('subX','Sub position',12,88,1,' m',room.width/100)}
        {slider('micX','Mic across',8,92,1,' m',room.width/100)}
        {slider('micY','Mic depth',18,92,1,' m',room.depth/100)}
      </div>
      <div>
        <label className="lc-field">Room EQ target
          <select value={target} onChange={e=>changeTarget(e.target.value==='worship'?'worship':Number(e.target.value))}>
            <option value="0">Flat</option>
            <option value="worship">Collaborate Worship · Room EQ</option>
            <option value="-1">Gentle tilt (−1 dB/octave)</option>
            <option value="-2">Steeper tilt (−2 dB/octave)</option>
          </select>
        </label>
        {target==='worship' && <p className="lc-note">The dashed target rises below 500 Hz and dips near 3 kHz. Compare the shape across seats before adjusting EQ. <Link to="/tuning-guide#room-curve">Explore the curve</Link></p>}
        <ResponsePlot traces={[result.original,result.target,result.predicted]} phase={false} label="Original, room target and predicted response in dB"/>
        <div className="lc-actions lc-eq-legend"><span>Original</span><span>Target</span><span>Predicted</span></div>
        <p>Target error · {result.before.toFixed(1)} → {result.after.toFixed(1)} dB RMS</p>
        <BandControls band={band} set={setBand}/>
        {slider('gain','System gain',-18,18,.5,' dB')}
        <label><input type="checkbox" checked={s.invert} onChange={e=>set({...s,invert:e.target.checked})}/> Invert sub polarity</label>
        <label className="lc-slider">
          <span>Delay balance<b>{s.delay===0?'No delay':(s.delay<0?'Main ':'Sub ')+Math.abs(s.delay)+' ms'}</b></span>
          <input aria-label="Delay balance" aria-valuetext={s.delay===0?'No delay':(s.delay<0?'Main ':'Sub ')+Math.abs(s.delay)+' ms'}
            type="range" min="-80" max="80" step=".1" value={s.delay} onChange={e=>set({...s,delay:+e.target.value})}/>
          <span>Delay main <small>0</small> Delay sub</span>
        </label>
        <button className="lc-btn" onClick={()=>set({...s,delay:Math.round(shift*10)/10})}>Align direct arrivals</button>
        {slider('crossover','Crossover',50,160,1,' Hz')}
      </div>
    </div>
    <details className="lc-baseline"><summary>How the model works</summary>
      <p>The stage diagram is schematic. Positions are measured from the left and front walls. Speakers sit 2 m from the front. The model combines distance loss, travel time, one rear reflection indoors and a simulated speaker peak. The original uses default settings at the current positions. These controls change the prediction only.</p>
    </details>
  </section>;
});

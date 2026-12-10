import { useEffect, useRef, useState } from 'react';
import { MapPin, Shield } from 'lucide-react';
import { SPEED_OF_SOUND_M } from '../../acoustics/roomPhysics';

export function interference(x:number, y:number, spacing:number, hz:number, delay:number, inverted:boolean) {
  const left = Math.max(.25, Math.hypot(x+spacing/2,y)), right = Math.max(.25,Math.hypot(x-spacing/2,y));
  const phase = 2*Math.PI*hz*((right-left)/SPEED_OF_SOUND_M + delay/1000) + (inverted ? Math.PI : 0);
  const amplitude = Math.hypot(1/left + Math.cos(phase)/right, Math.sin(phase)/right);
  return 20*Math.log10(Math.max(1e-6,amplitude/(1/left+1/right)));
}
function Slider({label, value, set, min, max, step=1, unit}: { label:string; value:number; set:(n:number)=>void; min:number; max:number; step?:number; unit:string }) {
  return <label className="lc-slider"><span>{label}<b>{value} {unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={e=>set(Number(e.target.value))}/></label>;
}
export function SubMap() {
  const [width,setWidth]=useState(24),[depth,setDepth]=useState(32),[spacing,setSpacing]=useState(8),[hz,setHz]=useState(80),[delay,setDelay]=useState(0),[invert,setInvert]=useState(false);
  const [seat,setSeat]=useState({x:.5,y:.5});
  const canvas=useRef<HTMLCanvasElement>(null);
  const x=(seat.x-.5)*width, y=seat.y*depth;
  useEffect(()=>{
    const el=canvas.current!, ctx=el.getContext('2d')!;
    const w=el.width, h=el.height, pixels=ctx.createImageData(w,h);
    const palette=[[49,31,72],[101,79,143],[53,103,128],[52,148,145],[152,223,181]];
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const loss=interference(((i+.5)/w-.5)*width,(j+.5)/h*depth,spacing,hz,delay,invert);
      const level=Math.min(3.999,Math.max(0,1+loss/24)*4), k=Math.floor(level), t=level-k, pos=(j*w+i)*4;
      for(let c=0;c<3;c++) pixels.data[pos+c]=palette[k][c]*(1-t)+palette[k+1][c]*t;
      pixels.data[pos+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    ctx.strokeStyle='#141c2b44';
    for(let i=1;i<8;i++){ctx.beginPath();ctx.moveTo(i*w/8,0);ctx.lineTo(i*w/8,h);ctx.moveTo(0,i*h/8);ctx.lineTo(w,i*h/8);ctx.stroke();}
    ctx.fillStyle='#f6ca7d';
    for(const sign of [-1,1]) {const px=(.5+sign*spacing/width/2)*w; ctx.fillRect(px-6,1,12,9);}
    ctx.beginPath();ctx.arc(seat.x*w,seat.y*h,6,0,Math.PI*2);ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();ctx.lineWidth=1;
  },[width,depth,spacing,hz,delay,invert,seat]);
  return <div className="lc-planning"><section className="lc-panel lc-pad"><span className="lc-kicker"><MapPin size={13}/> Audience coverage</span><h2>Sub cancellation map</h2>
    <div className="lc-map-stage">Stage · sub L / sub R</div><canvas width="520" height="340" ref={canvas} className="lc-map" aria-label="Predicted interference across the audience, stage at top" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();setSeat({x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height});}}/>
    <div className="lc-map-key"><span>−24 dB</span><i/><span>0 dB</span></div><p>Color shows loss relative to both subs arriving in phase at each seat. The model assumes two equal omnidirectional sources in free field.</p>
    <a className="lc-source" href="https://www.electrovoice.com/media/downloads/wp_subwoofer_arrays_v04-2.pdf">Electro-Voice subwoofer array guide ↗</a></section>
    <section className="lc-panel lc-pad"><h2>Array geometry</h2><Slider label="Frequency" value={hz} set={setHz} min={30} max={160} unit="Hz"/>
    <Slider label="Audience width" value={width} set={n=>{setWidth(n);setSpacing(Math.min(spacing,n));}} min={4} max={60} unit="m"/>
    <Slider label="Audience depth" value={depth} set={setDepth} min={4} max={80} unit="m"/>
    <Slider label="Sub spacing" value={spacing} set={setSpacing} min={0} max={width} step={.5} unit="m"/>
    <Slider label="Right sub delay" value={delay} set={setDelay} min={0} max={20} step={.1} unit="ms"/>
    <label className="lc-check"><input type="checkbox" checked={invert} onChange={e=>setInvert(e.target.checked)}/>Invert right sub polarity</label>
    <hr/><h3>Listener position</h3><Slider label="Across audience" value={+x.toFixed(1)} set={n=>setSeat({...seat,x:n/width+.5})} min={-width/2} max={width/2} step={.1} unit="m"/>
    <Slider label="From stage" value={+y.toFixed(1)} set={n=>setSeat({...seat,y:n/depth})} min={0} max={depth} step={.1} unit="m"/>
    <strong className="lc-result">{interference(x,y,spacing,hz,delay,invert)<-60?'Below −60':interference(x,y,spacing,hz,delay,invert).toFixed(1)} dB at listener</strong></section></div>;
}

export function Limiter() {
  const [data,setData]=useState({power:'',impedance:'',gain:'',margin:'3',peak:'',clip:'',fullScale:''});
  const fields = [
    ['power','Continuous driver rating (W)','500'],['impedance','Nominal impedance (Ω)','8'],['gain','Amplifier voltage gain (dB)','32'],
    ['margin','Operating margin (dB)','3'],['peak','Manufacturer peak limit (Vpeak, optional)',''],
    ['clip','Amplifier clip voltage (Vrms, optional)',''],['fullScale','DSP output at 0 dBFS (dBu, optional)','']
  ] as const;
  const {power,impedance,gain,margin,peak,clip,fullScale}=data;
  const valid=+power>0 && +impedance>0 && gain!=='' && margin!=='' && +margin>=0 && (!peak || +peak>0) && (!clip || +clip>0) && Object.values(data).every(v=>Number.isFinite(Number(v)));
  const scale=10**(-Number(margin)/20), clipLimit=clip ? +clip : Infinity;
  const rms=Math.min(Math.sqrt(+power * +impedance),clipLimit)*scale;
  const peakVolts=Math.min(+peak,clipLimit*Math.SQRT2)*scale;
  const threshold=(volts:number)=>20*Math.log10(volts/.775)-Number(gain);
  return <div className="lc-two"><section className="lc-panel lc-pad"><span className="lc-kicker"><Shield size={13}/> Driver protection</span><h2>Speaker limiter</h2>
    <p>Enter the ratings for one driver or cabinet and the actual amplifier gain, including attenuators.</p><div className="lc-form">{fields.map(([key,label,placeholder])=><label className="lc-field" key={key}>{label}<input type="number" step="any" min={key==='gain'||key==='fullScale'?undefined:0} placeholder={placeholder} value={data[key]} onChange={e=>setData({...data,[key]:e.target.value})}/></label>)}</div></section>
    <section className="lc-panel lc-pad"><h2>Processor settings</h2><div className="lc-reading"><span>Thermal output ceiling</span><strong>{valid?rms.toFixed(1):'—'} <small>Vrms</small></strong></div>
    <div className="lc-reading"><span>RMS limiter threshold at amplifier input</span><strong>{valid?threshold(rms).toFixed(1):'—'} <small>dBu</small></strong></div>
    {valid && fullScale && <p className="lc-note">DSP RMS threshold {(threshold(rms)-Number(fullScale)).toFixed(1)} dBFS, referenced to a full-scale sine.</p>}
    {valid && +peak>0 && <div className="lc-reading"><span>Peak output ceiling</span><strong>{peakVolts.toFixed(1)} <small>Vpeak</small></strong><p>{threshold(peakVolts/Math.SQRT2).toFixed(1)} dBu input, sine-equivalent peak threshold.{fullScale && ` DSP peak threshold ${(threshold(peakVolts/Math.SQRT2)-Number(fullScale)).toFixed(1)} dBFS.`}</p></div>}
    <p className="lc-note">Thermal voltage is √(watts × ohms), reduced by the operating margin. Use the manufacturer’s high-pass filter, peak limit and attack/release times for excursion protection. Verify thresholds against your processor’s detector convention and amplifier clip voltage.</p>
    <a className="lc-source" href="https://www.powersoft.com/en/faq" target="_blank" rel="noreferrer">Powersoft limiter reference ↗</a></section></div>;
}

export function FillDelay() {
  const [mainPath, setMainPath] = useState('24');
  const [fillPath, setFillPath] = useState('8');
  const valid = [mainPath, fillPath].every(value => value.trim() !== '' && Number.isFinite(+value) && +value >= 0 && +value <= 500);
  const difference = (+mainPath - +fillPath) * 1000 / SPEED_OF_SOUND_M;

  return (
    <div className="lc-two">
      <section className="lc-panel lc-pad">
        <h2>Fill delay planner</h2>
        <p>Pick a seat where both speakers are audible. Measure the straight-line path from each speaker to that same seat.</p>
        <div className="lc-actions lc-form">
          <label className="lc-field">Main to listener (m)<input type="number" min="0" max="500" step="any" value={mainPath} onChange={event => setMainPath(event.target.value)} /></label>
          <label className="lc-field">Fill to listener (m)<input type="number" min="0" max="500" step="any" value={fillPath} onChange={event => setFillPath(event.target.value)} /></label>
        </div>
      </section>
      <section className="lc-panel lc-pad">
        <h2>Predicted arrival match</h2>
        <p role="status" className="lc-result">{!valid ? 'Enter both path lengths between 0 and 500 m.' : difference < -0.005
          ? `The fill already arrives ${Math.abs(difference).toFixed(2)} ms later.`
          : `Add ${Math.max(0, difference).toFixed(2)} ms to the fill.`}</p>
        <p>{valid && difference < -0.005
          ? 'A delay on the fill would move its arrival later. Check placement or whether delaying the earlier main is suitable for the rest of the audience.'
          : 'This estimate uses 343 m/s. Check the actual arrival times at the seat with each speaker playing alone, then listen and verify at nearby seats.'}</p>
      </section>
    </div>
  );
}

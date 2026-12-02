import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Activity, AudioLines, Power } from 'lucide-react';
import type { EqSnapshot } from '../../data/instruments';
import { eqBands, eqResponse } from '../../audio/channelEq';
import { clamp, trainerAudio } from '../../audio/trainerEngine';
import { EqEncoder } from './EqEncoder';
import '../../styles/channel-eq.css';

interface Props {
  params: EqSnapshot; lowShelf: boolean; playing: boolean; bypass: boolean;
  setBypass(value: boolean): void; onEdit(patch: Partial<EqSnapshot>): void;
}
const left = 36, top = 16, bottom = 202;
const y = (db: number) => top + (15-db)/30*(bottom-top);
const formatHz = (hz: number) => hz >= 1000 ? Number((hz/1000).toFixed(2))+'k' : String(hz);

export function ChannelEq({ params, lowShelf, playing, bypass, setBypass, onEdit }: Props) {
  const [selected,setSelected] = useState(1), [rta,setRta] = useState(true);
  const [width,setWidth] = useState(700);
  const screen = useRef<HTMLDivElement>(null), spectrum = useRef<SVGPathElement>(null);
  const drag = useRef<{ band: number; pointer: number; startX: number; startY: number; frequency: number; gain: number } | null>(null);
  const rate = trainerAudio.getSampleRate(), maxHz = Math.min(20000,rate*.499);
  const right = width-21;
  const band = eqBands[selected];
  const x = (freq: number) => left+Math.log(freq/20)/Math.log(maxHz/20)*(right-left);
  const context = useMemo(() => new OfflineAudioContext(1,1,rate), [rate]);
  const frequencies = useMemo(() => Float32Array.from({length: 400}, (_,i)=>20*(maxHz/20)**(i/399)), [maxHz]);
  const response = useMemo(() => eqResponse(context,params,lowShelf,bypass,frequencies), [context,params,lowShelf,bypass,frequencies]);
  const path = (db: Float32Array) => Array.from(db,(v,i)=>
    (i?'L':'M')+(left+i/(db.length-1)*(right-left)).toFixed(1)+','+y(v).toFixed(1)).join(' ');
  useEffect(() => {
    const ro = new ResizeObserver(([entry])=>{ if(entry.contentRect.width) setWidth(Math.round(entry.contentRect.width)); });
    ro.observe(screen.current!); return ()=>ro.disconnect();
  },[]);
  useEffect(() => {
    if (!playing || !rta) return;
    const analyser = trainerAudio.getInstrumentAnalyser();
    // The parent starts playback in an effect after this component mounts.
    let bins = new Float32Array(analyser?.frequencyBinCount || 1024);
    const draw = () => {
      const node = trainerAudio.getInstrumentAnalyser();
      if (!node || !spectrum.current) return;
      if (bins.length!==node.frequencyBinCount) bins=new Float32Array(node.frequencyBinCount);
      node.getFloatFrequencyData(bins);
      const points = Array.from({length:128}, (_,i)=>{
        const f=20*(maxHz/20)**(i/127);
        const db=bins[clamp(Math.round(f*node.fftSize/rate),0,bins.length-1)];
        return (left+i/127*(right-left)).toFixed(1)+','+(bottom-clamp((db+90)/90,0,1)*(bottom-top)).toFixed(1);
      });
      spectrum.current.setAttribute('d', `M${left},${bottom} L${points.join(' L')} L${right},${bottom} Z`);
    };
    draw(); const id=window.setInterval(draw,50); return ()=>clearInterval(id);
  },[playing,rta,maxHz,rate,right]);
  function edit(patch: Partial<EqSnapshot>) { if(bypass) setBypass(false); onEdit(patch); }
  function move(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d || e.pointerId!==d.pointer) return;
    const rect=e.currentTarget.getBoundingClientRect(), b=eqBands[d.band];
    const dx=(e.clientX-d.startX)*width/rect.width, dy=(e.clientY-d.startY)*226/rect.height;
    const freq=clamp(Math.round(d.frequency*(maxHz/20)**(dx/(right-left))),20,b.gain ? maxHz : 500);
    const patch: Partial<EqSnapshot> = { [b.frequency]:freq };
    if (b.gain) patch[b.gain]=clamp(Math.round((d.gain-dy*30/(bottom-top))*10)/10,-15,15);
    edit(patch);
  }
  const ticks = width<450 ? [20,100,500,2000,10000,20000] : [20,50,100,200,500,1000,2000,5000,10000,20000];
  const total = path(response.combined);
  const shelfName = lowShelf?'Low shelf':'High shelf';
  return <section className={'peq'+(bypass?' peq-off':'')} style={{'--peq-band':band.color} as CSSProperties} aria-label="Channel equalizer">
    <div className="peq-bar"><div className="peq-title"><AudioLines size={18}/><h3>Parametric EQ</h3></div>
      <div className="peq-switches"><button aria-pressed={rta} onClick={()=>setRta(!rta)} title="Show audition spectrum"><Activity size={13}/> RTA</button>
      <button aria-pressed={!bypass} onClick={()=>setBypass(!bypass)}><Power size={13}/> {bypass?'Bypassed':'EQ on'}</button></div></div>
    <div ref={screen} className="peq-screen">
      <svg viewBox={`0 0 ${width} 226`} className="peq-graph" role="group" aria-label="EQ response and draggable filter nodes"
        onPointerMove={move} onPointerUp={()=>{drag.current=null;}} onLostPointerCapture={()=>{drag.current=null;}}>
        <defs><clipPath id="peq-clip"><rect x={left} y={top} width={right-left} height={bottom-top}/></clipPath>
        <linearGradient id="peq-rta" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#638cb0" stopOpacity=".7"/><stop offset="1" stopColor="#354e6b" stopOpacity=".22"/></linearGradient></defs>
        {[-12,-6,0,6,12].map(db=><g key={db}><line className={db===0?'peq-zero':''} x1={left} x2={right} y1={y(db)} y2={y(db)}/><text x={left-8} y={y(db)+3} textAnchor="end">{db>0?'+':''}{db}</text></g>)}
        {ticks.filter(f=>f<=maxHz).map(f=><g key={f}><line x1={x(f)} x2={x(f)} y1={top} y2={bottom}/><text x={x(f)} y={bottom+16} textAnchor="middle">{formatHz(f)}</text></g>)}
        <text x="6" y="12">dB</text>
        <g clipPath="url(#peq-clip)">{playing && rta && <path ref={spectrum} fill="url(#peq-rta)"/>}
        <path d={path(response.bands[selected])+` L${right},${y(0)} L${left},${y(0)} Z`} fill={band.color} opacity=".13"/>
        <path d={path(response.bands[selected])} stroke={band.color} fill="none" strokeDasharray="4 4" opacity=".85"/>
        <path data-response="combined" d={total} stroke={bypass?'#91a0ad':'#edf4ed'} strokeWidth="2.5" fill="none" strokeLinejoin="round"/></g>
        {eqBands.map((b,i)=>{
          const f=params[b.frequency], index=clamp(Math.round(Math.log(f/20)/Math.log(maxHz/20)*399),0,399);
          return <g key={b.id} transform={`translate(${x(f)} ${clamp(y(response.combined[index]),top+9,bottom-9)})`}
            className="peq-node" data-band={b.id} aria-label={b.name}
            onPointerDown={e=>{
              if(!e.isPrimary || e.button!==0) return;
              e.preventDefault(); setSelected(i);
              e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId);
              drag.current={band:i,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,frequency:f,gain:b.gain?params[b.gain]:0};
            }}>
            <circle r="16" fill="transparent"/>{i===selected && <circle r="12.6" stroke={b.color} strokeWidth="1.2" fill="#111a21"/>}
            <circle r="8.8" fill={b.color}/><text textAnchor="middle" dy="3.1">{b.id}</text></g>;
        })}
      </svg>
    </div>
    <div className="peq-bands" role="group" aria-label="Select EQ band">{eqBands.map((b,i)=><button key={b.id} aria-pressed={i===selected} style={{'--ink':b.color} as CSSProperties}
      onClick={()=>setSelected(i)}><span className="peq-chip">{b.id}</span><span>{i===3?shelfName:b.name}<small>{formatHz(params[b.frequency])} Hz</small></span></button>)}</div>
    <div className="peq-controls"><EqEncoder label="Frequency" unit="Hz" color={band.color} value={params[band.frequency]} min={20} max={selected ? maxHz : 500} step={1} logarithmic change={v=>edit({[band.frequency]:v})}/>
      {band.gain && <EqEncoder label="Gain" unit="dB" color={band.color} value={params[band.gain]} min={-15} max={15} step={.1} change={v=>edit({[band.gain!]:v})}/>}
      {band.q && <EqEncoder label="Q" unit="" color={band.color} value={params[band.q]} min={.2} max={12} step={.1} logarithmic change={v=>edit({[band.q!]:v})}/>}
      {!band.gain && <small>{params.hpf===20?'Off at 20 Hz':'12 dB/octave'}</small>}
    </div>
  </section>;
}


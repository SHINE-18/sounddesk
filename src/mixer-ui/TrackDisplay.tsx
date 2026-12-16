import { memo, useEffect, useRef } from 'react';
import { AudioLines } from 'lucide-react';
import { multitrackAudio } from '../audio-engine/multitrackEngine';
import type { InstrumentRole } from '../audio/fxPresets';

type WaveProps = {
  id:string; role:InstrumentRole; color:string; width:number;
  offset:number; duration:number; version:number;
};

export const TrackWave = memo(function TrackWave({id,role,color,width,offset,duration,version}:WaveProps) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!;
    const ctx=canvas.getContext('2d');
    if(!ctx) return;
    const buffer=multitrackAudio.trackBuffer(id,role);
    const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
    const columns=canvas.width=Math.min(16384,Math.ceil(width*2));
    canvas.height=120;
    const start=Math.round(offset*buffer.sampleRate);
    const step=Math.min(buffer.length-start,Math.round(duration*buffer.sampleRate))/columns;
    ctx.fillStyle=color;
    ctx.globalAlpha=.4;
    ctx.fillRect(0,59,columns,2);
    ctx.globalAlpha=1;
    for(let x=0;x<columns;x++){
      const from=start+Math.floor(x*step), end=start+Math.ceil((x+1)*step);
      let low=0,high=0;
      for(const samples of channels){
        for(let i=from;i<end && i<samples.length;i++){
          low=Math.min(low,samples[i]);
          high=Math.max(high,samples[i]);
        }
      }
      ctx.fillRect(x,60-high*59,1,(high-low)*59);
    }
  },[id,role,color,width,offset,duration,version]);
  return <canvas className="track-wave" ref={ref} aria-hidden="true"/>;
});

const ticks=[20,50,100,200,500,1000,2000,5000,10000,20000];
const position=(hz:number)=>Math.log10(hz/20)/3;

export const TrackSpectrum=memo(function TrackSpectrum({id,name,color,playing}:{
  id:string;name:string;color:string;playing:boolean;
}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!;
    const ctx=canvas.getContext('2d');
    if(!ctx) return;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if(!playing) return;
    const monitor=multitrackAudio.monitorTrack(id);
    if(!monitor) return;
    const {analyser}=monitor;
    const bins=new Float32Array(analyser.frequencyBinCount);
    const hzPerBin=analyser.context.sampleRate/analyser.fftSize;
    let frame=0,last=-Infinity;
    function draw(now:number){
      frame=requestAnimationFrame(draw);
      if(now-last<33 || !ctx) return;
      last=now;
      analyser.getFloatFrequencyData(bins);
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(canvas.width!==width*2 || canvas.height!==height*2){
        canvas.width=width*2;
        canvas.height=height*2;
        ctx.scale(2,2);
      }
      ctx.clearRect(0,0,width,height);
      ctx.beginPath();
      ctx.moveTo(0,height);
      // Keep the strongest bin in each pixel so narrow high-frequency peaks survive.
      let prev=-1,peak=height;
      for(let i=Math.ceil(20/hzPerBin);i<bins.length && i*hzPerBin<=20000;i++){
        const x=Math.floor(position(i*hzPerBin)*width);
        if(x!==prev){
          if(prev>=0) ctx.lineTo(prev,peak);
          peak=height;
          prev=x;
        }
        peak=Math.min(peak,Math.max(0,-bins[i]*height/90));
      }
      ctx.lineTo(prev,peak);
      ctx.strokeStyle=color;
      ctx.lineWidth=1.7;
      ctx.stroke();
      ctx.lineTo(width,height);
      const fill=ctx.createLinearGradient(0,0,0,height);
      fill.addColorStop(0,color+'aa');
      fill.addColorStop(1,color+'09');
      ctx.fillStyle=fill;
      ctx.fill();
    }
    frame=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(frame);monitor.close()};
  },[id,color,playing]);
  return <div className="track-spectrum">
    <div className="spectrum-title">
      <AudioLines size={17} color={color} aria-hidden="true"/>
      <strong>Frequency spectrum</strong><span>{name}</span>
      <small>Post-fader · dBFS</small>
    </div>
    <div className="spectrum-grid" role="img" aria-label={name+' frequency spectrum, 20 Hz to 20 kHz, after the fader'}>
      {[0,-30,-60,-90].map(db=><div key={db} style={{top:-db/90*100+'%'}}><span>{db}</span></div>)}
      {ticks.map(hz=><i key={hz} data-hz={hz} style={{left:position(hz)*100+'%'}}><span>{hz===20?'20 Hz':hz>=1000?hz/1000+'k':hz}</span></i>)}
      <canvas ref={ref}/>
      {!playing && <b>Press Play to see live frequencies</b>}
    </div>
  </div>;
});

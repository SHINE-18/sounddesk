import { useEffect, useRef, useState } from 'react';
import { soundDeskAudio } from '../audio-engine/audioEngine';

import type { Clip } from '../audio-engine/sessions';

export function VocalInput({load,stop,busy,duration,channel}:{duration?:number;channel?:number;busy:(value:boolean)=>void;load:(clip:Clip)=>void;stop:()=>void}) {
  const [phase,setPhase] = useState<'ready'|'waiting'|'recording'|'decoding'>('ready');
  const [error,setError] = useState('');
  useEffect(()=>{
    busy(phase!=='ready');
    return ()=>busy(false);
  },[phase,busy]);
  const recorder = useRef<MediaRecorder|null>(null);
  const version = useRef(0);
  useEffect(()=>{
    function cancel() {
      version.current++;
      const r = recorder.current;
      if (r) {
        r.onstop = null;
        if(r.state!=='inactive') r.stop();
        r.stream.getTracks().forEach(t=>t.stop());
        recorder.current=null;
      }
      setPhase('ready');
    }
    function hidden(){ if(document.hidden) cancel(); }
    document.addEventListener('visibilitychange',hidden);
    return ()=>{document.removeEventListener('visibilitychange',hidden);cancel();};
  },[]);
  async function decode(blob:Blob,id:number){
    setPhase('decoding');
    setError('');
    try {
      if(blob.size>30*1024*1024) throw Error();
      const ctx = await soundDeskAudio.ensureRunning();
      const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
      if(version.current===id) load({buffer,blob,name:blob instanceof File?blob.name:'Mic recording'});
    } catch {
      if(version.current===id) setError('Could not decode audio. Try a WAV or MP3 under 30 MB.');
    } finally {
      if(version.current===id) setPhase('ready');
    }
  }
  async function record(){
    stop();
    setPhase('waiting');
    setError('');
    const id=++version.current;
    let stream:MediaStream|undefined;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(id!==version.current) {
        stream.getTracks().forEach(t=>t.stop());
        return;
      }
      const r = new MediaRecorder(stream);
      recorder.current=r;
      const parts:Blob[]=[];
      r.ondataavailable=e=>parts.push(e.data);
      r.onstop=()=>{
        r.stream.getTracks().forEach(t=>t.stop());
        recorder.current=null;
        if(version.current===id) void decode(new Blob(parts,{type:r.mimeType}),id);
      };
      r.start();
      setPhase('recording');
      window.setTimeout(()=>{if(r.state==='recording')r.stop();},30000);
    } catch {
      stream?.getTracks().forEach(t=>t.stop());
      if(version.current===id) {
        setError('Microphone unavailable. Check permission or choose a file.');
        setPhase('ready');
      }
    }
  }
  return <>
    <p>{channel!==undefined ? 'Replace channel '+(channel+1)+' with a file or microphone recording. Each track loops at its own length.' : duration ? 'Vocal loaded ('+duration.toFixed(1)+' s). Try a gentle cut near 250 Hz.' : 'Replace Keys with a vocal and listen solo. Save a session to keep the recording.'}</p>
    <input aria-label={channel===undefined?"Vocal file":"Instrument file"} type="file" accept="audio/*" disabled={phase!=='ready'}
      onChange={e=>{
        const file=e.target.files?.[0];
        e.target.value='';
        if(file){stop();void decode(file,++version.current);}
      }}/>
    <button disabled={phase==='waiting'||phase==='decoding'} onClick={phase==='recording'?()=>recorder.current?.stop():record}>
      {{ready:'Record up to 30 s',waiting:'Waiting for mic…',recording:'Finish recording',decoding:'Loading…'}[phase]}
    </button>
    {error && <p role="alert">{error}</p>}
  </>;
}

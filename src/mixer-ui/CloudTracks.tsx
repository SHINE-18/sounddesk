import { useState } from 'react';
import {cloud,useAccount} from '../cloud';
import {soundDeskAudio} from '../audio-engine/audioEngine';
import type {Clip} from '../audio-engine/sessions';

export function CloudTracks({load,stop,busy}:{load:(clip:Clip)=>void; stop:()=>void; busy:(value:boolean)=>void}) {
  const user=useAccount();
  const [names,setNames]=useState<string[]>([]);
  const [message,setMessage]=useState('');
  const [pending,setPending]=useState(false);
  if(!user||!cloud)return null;
  const bucket=cloud.storage.from('sounddesk-library');
  const admin=user.app_metadata.sounddesk_admin===true;
  async function run(fn:()=>Promise<void>){
    setMessage('');setPending(true);busy(true);
    try{await fn();}
    catch{setMessage('Library unavailable. Check access, file type and cloud setup.');}
    finally{setPending(false);busy(false);}
  }
  async function refresh(){
    const {data,error}=await bucket.list('',{limit:1000});
    if(error)throw error;
    setNames(data.filter(f=>f.id).map(f=>f.name));
    if(!data.length)setMessage('No shared tracks yet.');
  }
  return <fieldset disabled={pending} className="an-library-row">
    <button onClick={()=>run(refresh)}>Browse shared tracks</button>
    {admin && <label>Add shared audio <input type="file" accept="audio/*" onChange={e=>{
      const file=e.target.files?.[0];e.target.value='';
      if(!file||!confirm('Share this track with all signed-in learners?'))return;
      void run(async()=>{
        const {error}=await bucket.upload(file.name.replace(/[^a-zA-Z0-9_.-]/g,'_'),file);
        if(error)throw error;
        await refresh();
      });
    }}/></label>}
    {names.map(name=><div key={name}>
      <button onClick={()=>run(async()=>{
        stop();
        const ctx=await soundDeskAudio.ensureRunning();
        const {data:blob,error}=await bucket.download(name);
        if(error)throw error;
        load({name,blob,buffer:await ctx.decodeAudioData(await blob.arrayBuffer())});
      })}>{name}</button>
      {admin && <button onClick={()=>{if(confirm('Remove '+name+' from the shared library?'))void run(async()=>{
        const {error}=await bucket.remove([name]);
        if(error)throw error;
        await refresh();
      });}}>Remove</button>}
    </div>)}
    <span role="status">{pending?'Working…':message}</span>
  </fieldset>;
}

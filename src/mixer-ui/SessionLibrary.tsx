import { useEffect, useRef, useState } from 'react';
import { soundDeskAudio } from '../audio-engine/audioEngine';
import {cloudSessions,useAccount} from '../cloud';
import * as local from '../audio-engine/sessions';
import {type MixState,type Session} from '../audio-engine/sessions';

interface Props {
  mix:MixState;
  restore:(mix:MixState)=>void;
  stop:()=>void;
  disabled:boolean;
}

export function SessionLibrary({mix,restore,stop,disabled}:Props) {
  const user=useAccount();
  const [remote,setRemote]=useState(false);
  const online=!!user && remote;
  const {listSessions,saveSession,readSession,deleteSession}=online?cloudSessions(user.id):local;
  const dialog=useRef<HTMLDialogElement>(null);
  const [list,setList]=useState<Session[]>([]);
  const [title,setTitle]=useState('');
  const [id,setId]=useState('');
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState('');
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);

  async function run(action?:()=>Promise<void>) {
    setPending(true);
    setMessage('');
    try {
      await action?.();
      setList(await listSessions());
    } catch(error) {
      setList([]);
      setMessage(online?'Cloud action failed. Check your connection and Supabase setup.':error instanceof DOMException && error.name==='QuotaExceededError'
        ? 'Device storage is full. Free space and try saving again.'
        : 'Could not access the session. Check audio compatibility and browser storage.');
    } finally {setPending(false);}
  }
  useEffect(()=>{
    if(dialog.current?.open) void run();
    setId('');
  },[online,user?.id]);
  function show() {
    stop();
    dialog.current?.showModal();
    void run();
  }
  function save(key:string) {
    void run(async()=>{
      const entry=await saveSession(key || crypto.randomUUID(),title,mix);
      setId(entry.id);
      setTitle(entry.title);
      setMessage('Saved '+entry.title+(online?' in the cloud.':' on this device.'));
    });
  }
  function open(entry:Session) {
    if(!window.confirm('Open '+entry.title+'? Unsaved changes to this mix will be replaced.')) return;
    void run(async()=>{
      const session=await readSession(entry.id,await soundDeskAudio.ensureRunning());
      if(!mounted.current) return;
      restore(session);
      setTitle(entry.title);
      setId(entry.id);
      dialog.current?.close();
    });
  }
  function remove(entry:Session) {
    if(!window.confirm('Delete '+entry.title+' and its recordings from '+(online?'the cloud?':'this browser?'))) return;
    void run(async()=>{
      await deleteSession(entry.id);
      if(id===entry.id) setId('');
      setMessage('Session deleted.');
    });
  }
  const current=list.find(item=>item.id===id);
  return <>
    <button className="an-session-open" disabled={disabled} onClick={show}>Sessions{current?' · '+current.title:''}</button>
    <dialog className="an-library" ref={dialog} aria-labelledby="sessions-title" onCancel={e=>{if(pending)e.preventDefault();}}>
      <div className="an-library-row">
        <h2 id="sessions-title">Practice sessions</h2>
        <button disabled={pending} onClick={()=>dialog.current?.close()}>Close</button>
      </div>
      {user && <select aria-label="Session storage" disabled={pending} value={online?'cloud':'local'} onChange={e=>{setList([]);setRemote(e.target.value==='cloud');}}>
        <option value="local">This device</option><option value="cloud">My cloud</option>
      </select>}
      <p>{online?'Save a new private copy of this mix and its recordings to your account.':'Local saves stay in this browser. Clearing site data removes them.'}</p>
      <fieldset disabled={pending}>
        <label>Session name
          <input value={title} maxLength={64} onChange={e=>setTitle(e.target.value)} placeholder="Sunday rehearsal"/>
        </label>
        <div className="an-library-row">
          <button className="an-save" disabled={!title.trim()} onClick={()=>save('')}>Save new session</button>
          {!online && current && <button disabled={!title.trim()} onClick={()=>save(id)}>Update session</button>}
        </div>
        <h3>{online?'Saved in the cloud':'Saved on this device'}</h3>
        {list.map(item=><div className="an-library-row" key={item.id}>
          <div><strong>{item.title}</strong>
            <small>{new Date(item.updated).toLocaleString()} · {item.kit==='trio'?'Upright trio':'Synth band'}</small>
            <small>{item.names.filter(Boolean).join(' · ')}</small>
          </div>
          <button onClick={()=>open(item)}>Open</button>
          <button onClick={()=>remove(item)}>Delete</button>
        </div>)}
        {!list.length && !pending && !message && <p>No saved sessions yet.</p>}
      </fieldset>
      <p role="status">{pending?'Working…':message}</p>
    </dialog>
  </>;
}

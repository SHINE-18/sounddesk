import { validMix, type Strip } from './practice.ts';

export type Kit = 'trio' | 'synth';
export type Clip = {blob:Blob; name:string; buffer:AudioBuffer};
export type Session = {
  id:string; title:string; updated:number; kit:Kit; mode:string;
  selected:number; vocal:boolean; strips:Strip[]; names:(string|null)[];
};
export type MixState = Pick<Session,'kit'|'mode'|'selected'|'strips'|'vocal'> & {clips:(Clip|null)[]};

function openDatabase():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('sounddesk-practice',1);
    request.onupgradeneeded=()=>{
      request.result.createObjectStore('sessions',{keyPath:'id'});
      request.result.createObjectStore('audio');
    };
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}

// Commit metadata and audio together. Listing sessions never loads the blobs.
async function transaction<T>(mode:IDBTransactionMode,run:(metadata:IDBObjectStore,audio:IDBObjectStore)=>()=>T) {
  const db=await openDatabase();
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction(['sessions','audio'],mode);
      tx.onabort=()=>reject(tx.error ?? Error('Session storage unavailable'));
      try {
        const result=run(tx.objectStore('sessions'),tx.objectStore('audio'));
        tx.oncomplete=()=>resolve(result());
      } catch(error) {
        tx.abort();
        reject(error);
      }
    });
  } finally { db.close(); }
}

export function validSession(entry:Session) {
  return !!entry && typeof entry.id==='string' && typeof entry.title==='string' && !!entry.title.trim() &&
    Number.isFinite(entry.updated) && ['trio','synth'].includes(entry.kit) && validMix(entry.strips) &&
    ['mix','balance','ear','gain','instrument','compress','voice','save'].includes(entry.mode) &&
    Array.isArray(entry.names) && entry.names.length===3 && entry.names.every(n=>n===null || typeof n==='string') &&
    typeof entry.vocal==='boolean' && (!entry.vocal || entry.names[2]!==null) && [0,1,2].includes(entry.selected);
}

export function listSessions() {
  return transaction('readonly',store=>{
    const req=store.getAll();
    return ()=>(req.result as Session[]).filter(validSession).sort((a,b)=>b.updated-a.updated);
  });
}
export function saveSession(id:string,title:string,mix:MixState) {
  const {clips,...state}=mix;
  const entry:Session={...state,id,title:title.trim(),updated:Date.now(),names:clips.map(c=>c?.name??null)};
  return transaction('readwrite',(store,audio)=>{
    if(!validSession(entry)) throw Error("Invalid session");
    store.put(entry);
    audio.put(clips.map(c=>c?.blob??null),id);
    return ()=>entry;
  });
}
export function deleteSession(id:string) {
  return transaction('readwrite',(store,audio)=>{
    store.delete(id);
    audio.delete(id);
    return ()=>undefined;
  });
}
export async function readSession(id:string,ctx:AudioContext) {
  const [entry,files]=await transaction('readonly',(store,audio)=>{
    const meta=store.get(id),data=audio.get(id);
    return ()=>[meta.result,data.result] as [Session,(Blob|null)[]];
  });
  if(!validSession(entry) || !Array.isArray(files) || files.length!==3) throw Error('Invalid session');
  const clips=await Promise.all(files.map(async(blob,i)=>{
    const name=entry.names[i];
    if(blob===null && name===null) return null;
    if(!(blob instanceof Blob)||typeof name!=='string') throw Error('Invalid recording');
    return {name,blob,buffer:await ctx.decodeAudioData(await blob.arrayBuffer())};
  }));
  return {...entry,clips};
}

import { createClient, type User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { validSession, type MixState, type Session } from './audio-engine/sessions';

const env=(import.meta as ImportMeta & {env:Record<string,string>}).env;
export const cloud=env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY
  ? createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY) : null;

export async function googleEnabled():Promise<boolean> {
  if (!cloud) return false;
  try {
    const response=await fetch(env.VITE_SUPABASE_URL+'/auth/v1/settings',{
      headers:{apikey:env.VITE_SUPABASE_PUBLISHABLE_KEY},cache:'no-store'
    });
    return response.ok && (await response.json()).external?.google===true;
  } catch { return false; }
}

export function useAccount(){
  const [user,setUser]=useState<User|null>(null);
  useEffect(()=>{
    const auth=cloud?.auth.onAuthStateChange((_,s)=>setUser(s?.user??null));
    return ()=>auth?.data.subscription.unsubscribe();
  },[]);
  return user;
}

export function cloudSessions(owner:string) {
  const db=cloud!;
  const table=()=>db.from('sounddesk_sessions');
  const storage=db.storage.from('sounddesk-audio');
  async function listSessions():Promise<Session[]> {
    const {data,error}=await table().select('mix').eq('owner',owner);
    if(error) throw error;
    return data.map(row=>row.mix).filter(validSession).sort((a,b)=>b.updated-a.updated);
  }
  async function saveSession(id:string,title:string,mix:MixState) {
    const {clips,...state}=mix;
    const entry={...state,id,title:title.trim(),updated:Date.now(),names:clips.map(c=>c?.name??null)};
    if(!validSession(entry)) throw Error('Invalid session');
    const audio:(string|null)[]=[];
    try {
      for(const clip of clips){
        if(!clip){audio.push(null);continue;}
        const path=owner+'/'+id+'/'+crypto.randomUUID();
        const {error}=await storage.upload(path,clip.blob);
        if(error) throw error;
        audio.push(path);
      }
    } catch(error){
      await storage.remove(audio.filter((p):p is string=>!!p));
      throw error;
    }
    const {error}=await table().insert({owner,id,mix:entry,audio});
    if(error){
      if(error.code) await storage.remove(audio.filter((p):p is string=>!!p));
      throw error;
    }
    return entry;
  }
  async function row(id:string){
    const {data,error}=await table().select('mix,audio').eq('owner',owner).eq('id',id).single();
    if(error) throw error;
    const entry:Session=data.mix, files:(string|null)[]=data.audio;
    if(!validSession(entry)||entry.id!==id||!Array.isArray(files)||files.length!==3||
       files.some((p,i)=>p===null?entry.names[i]!==null:typeof p!=='string'||!p.startsWith(owner+'/'+id+'/'))) throw Error('Invalid audio');
    return {entry,files};
  }
  async function readSession(id:string,ctx:AudioContext){
    const {entry,files}=await row(id);
    const clips=await Promise.all(files.map(async(path,i)=>{
      if(!path)return null;
      const {data:blob,error}=await storage.download(path);
      if(error)throw error;
      return {name:entry.names[i]!,blob,buffer:await ctx.decodeAudioData(await blob.arrayBuffer())};
    }));
    return {...entry,clips};
  }
  async function deleteSession(id:string){
    const {files}=await row(id);
    const paths=files.filter((p):p is string=>!!p);
    if(paths.length){
      const {error}=await storage.remove(paths);
      if(error)throw error;
    }
    const {error}=await table().delete().eq('owner',owner).eq('id',id);
    if(error)throw error;
  }
  return {listSessions,saveSession,readSession,deleteSession};
}

import { useRef,useState } from 'react';
import { CircleUserRound,Headphones,CloudUpload,CloudDownload,LogOut,Pencil,X,AudioLines } from 'lucide-react';
import { cloud,googleEnabled,useAccount } from '../cloud';
import { ORDERED_LESSON_IDS,useAppStore } from '../store/useAppStore';

const soundChecks=[
  'Check one, two… Is this thing on?',
  'The best solo? The channel you forgot to unmute.',
  'Before you boost, try cutting the frequencies that mask the sound.',
  'Match the volume before and after EQ. Does it still sound better?'
];

export function Account(){
  const user=useAccount();
  const dialog=useRef<HTMLDialogElement>(null);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [register,setRegister]=useState(false);
  const [google,setGoogle]=useState(false);
  const [draft,setDraft]=useState<string|null>(null);
  const [check,setCheck]=useState(-1);
  const profile=user?.user_metadata;
  const name=[profile?.display_name,profile?.full_name,profile?.name]
    .find(value=>typeof value==='string' && value.trim())?.trim() ?? '';
  if(!cloud)return null;
  const client=cloud;
  async function run(fn:()=>Promise<string>){
    setBusy(true);setNotice('');
    try{setNotice(await fn());}
    catch {setNotice('Could not complete this action. Check your connection and cloud setup.');}
    finally{setBusy(false);}
  }
  async function progress(save:boolean){
    const state=useAppStore.getState();
    const db=client.from('sounddesk_progress');
    if(save){
      const {error}=await db.upsert({owner:user!.id,lessons:state.completedLessons,active:state.activeLessonId});
      if(error)throw error;
      return 'Lesson progress saved.';
    }
    const {data,error}=await db.select('lessons,active').eq('owner',user!.id).maybeSingle();
    if(error)throw error;
    if(!data)return 'No saved lessons yet.';
    if(!window.confirm('Replace lesson progress on this device with your cloud copy?'))return '';
    for(const id of ORDERED_LESSON_IDS)state.toggleLessonComplete(id,data.lessons.includes(id));
    if(ORDERED_LESSON_IDS.includes(data.active))state.setActiveLessonId(data.active);
    return 'Lesson progress restored.';
  }
  return <>
    <button className="nav-account" aria-label={user?'Account':'Sign in'} title={user?'Account':'Sign in'}
      onClick={()=>{
        setNotice('');
        setCheck(-1);
        setDraft(null);
        dialog.current?.showModal();
        if(!user) void googleEnabled().then(setGoogle);
      }}>{user?<Headphones size={21}/>:<CircleUserRound size={21}/>}</button>
    <dialog ref={dialog} className="account-box" aria-label="SoundDesk account">
      <button className="btn btn--ghost btn--sm" style={{float:'right'}} onClick={()=>dialog.current?.close()} aria-label="Close"><X size={19}/></button>
      <h2>{user?'Account':register?'Create account':'Sign in'}</h2>
      {user?<fieldset disabled={busy}>
        {draft===null ? <div className="account-identity">
          <button type="button" className="engineer-check" aria-label="Sound check" title="Sound check"
            onClick={()=>setCheck(i=>(i+1)%soundChecks.length)}>
            <Headphones size={29}/>
          </button>
          <div>
            <span>Sound engineer</span>
            <strong>{name || 'Your name'}</strong>
            <small>{user.email}</small>
          </div>
          <button className="btn btn--ghost btn--sm" onClick={()=>{setNotice('');setDraft(name);}}>
            <Pencil size={15} aria-hidden="true"/>{name?'Edit name':'Add name'}
          </button>
          {check>=0 && <output><AudioLines size={20} aria-hidden="true"/>{soundChecks[check]}</output>}
        </div> : <form onSubmit={event=>{
          event.preventDefault();
          const display_name=draft.trim();
          if(!display_name)return;
          void run(async()=>{
            const {error}=await client.auth.updateUser({data:{display_name}});
            if(error)return error.message;
            setDraft(null);
            return 'Name saved.';
          });
        }}>
          <label>Display name<input autoFocus autoComplete="name" maxLength={64} required value={draft}
            onChange={e=>setDraft(e.target.value)}/></label>
          <div>
            <button className="btn btn--primary" disabled={!draft.trim()}>Save name</button>
            <button type="button" className="btn btn--ghost" onClick={()=>setDraft(null)}>Cancel</button>
          </div>
        </form>}
        <p>Open Sessions in the analog mixer to save recordings to the cloud.</p>
        <button className="btn btn--primary" onClick={()=>run(()=>progress(true))}><CloudUpload size={18}/>Save lesson progress</button>
        <button className="btn btn--outline" onClick={()=>run(()=>progress(false))}><CloudDownload size={18}/>Restore lesson progress</button>
        <button className="btn btn--ghost" onClick={()=>run(async()=>{
          const {error}=await client.auth.signOut({scope:'local'});
          if(error)throw error;
          return 'Signed out. Local data remains on this device.';
        })}><LogOut size={17}/>Sign out</button>
      </fieldset>:<form onSubmit={e=>{
        e.preventDefault();
        const form=e.currentTarget;
        const values=new FormData(form);
        const credentials={email:String(values.get('email')).trim(),password:String(values.get('password'))};
        void run(async()=>{
          const result=register?await client.auth.signUp(credentials):await client.auth.signInWithPassword(credentials);
          if(result.error)return result.error.message;
          form.reset();setRegister(false);
          return result.data.session?'Signed in.':'Check your email to confirm your account.';
        });
      }}>
        <p>Sign in to use cloud storage. Close to continue as a guest.</p>
        {google && <>
          <button type="button" disabled={busy} className="btn btn--outline" onClick={()=>run(async()=>{
            if(location.pathname==='/analog' && !window.confirm('Google sign-in leaves this page. Save any unsaved recordings in Sessions first. Continue?')) return '';
            const {error}=await client.auth.signInWithOAuth({
              provider:'google',options:{redirectTo:window.location.origin+'/'}
            });
            return error?.message ?? 'Opening Google…';
          })}>Continue with Google</button>
          <small>Or use your email</small>
        </>}
        <label>Email<input type="email" name="email" autoComplete="email" required/></label>
        <label>Password<input type="password" name="password" autoComplete={register?'new-password':'current-password'} required/></label>
        <button disabled={busy} className="btn btn--primary">{register?'Create account':'Sign in'}</button>
        <button disabled={busy} type="button" className="btn btn--ghost" onClick={()=>{setRegister(!register);setNotice('');}}>{register?'Use existing account':'Create account'}</button>
      </form>}
      <p role="status">{busy?'Working…':notice}</p>
    </dialog>
  </>;
}

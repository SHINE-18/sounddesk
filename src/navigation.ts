export const labUrl = '/measure?tool=alignment&mode=beginner#tuning-modes';

export const pages = {
  lessons: { label:'Guided lessons', to:'/learn' },
  analog: { label:'Analog mixer', to:'/analog' },
  mixer: { label:'Multitrack mixer', to:'/mixer' },
  studio: { label:'Practice studio', to:'/mixing-station' },
  room: { label:'Room planner', to:'/room' },
  lab: { label:'Virtual tuning lab', to:labUrl },
  challenges: { label:'Challenges', to:'/challenges' },
  signal: { label:'Signal flow', to:'/signal-flow' },
  gear: { label:'Equipment guide', to:'/equipment' },
  guide: { label:'Tuning guide', to:'/tuning-guide' },
  measure: { label:'Measure', to:'/measure' },
} as const;

export type Page = keyof typeof pages;
export const exercises={
  'ear-training':{mode:'ear',label:'Guess the frequency'},
  eq:{mode:'mix',label:'Practice EQ sweeps'},
  compression:{mode:'compress',label:'Try the compressor'},
  'gain-staging':{mode:'gain',label:'Check your gain'},
} as const;

export const groups = [
  { title:'Learn', items:['lessons','challenges','signal','gear'] },
  { title:'Mix', items:['analog','mixer','studio'] },
  { title:'Rooms', items:['room','lab','guide'] },
] as const;

export const path:Page[] = ['lessons','analog','mixer','room','lab','challenges'];

export function currentPage(pathname:string,search:string):Page|undefined {
  if(pathname==='/live-sound'||pathname==='/measure') {
    const query=new URLSearchParams(search);
    return query.get('tool')==='alignment' && query.get('mode')==='beginner'?'lab':'measure';
  }
  return (Object.keys(pages) as Page[]).find(key=>pages[key].to===pathname);
}

export function resumePage(route:string) {
  const [pathname,search='']=route.split('#')[0].split('?');
  const key=currentPage(pathname,search);
  if(!key) return null;
  return { ...pages[key], to:key==='measure'||key==='studio'||key==='analog'?route:pages[key].to };
}

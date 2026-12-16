import { targetLevel, type RoomTarget } from './roomTarget.ts';
﻿import { filterMagnitude, type EqFilter, type Trace } from './systemAnalysis.ts';

export const venues = {
  Church: {width:16,depth:28,reflection:.46,peak:250},
  Auditorium: {width:28,depth:36,reflection:.22,peak:400},
  Outdoors: {width:32,depth:48,reflection:0,peak:125}
};
export const initialSetup = {
  venue:'Church' as keyof typeof venues, mainX:25, subX:50, micX:55, micY:45,
  gain:0, invert:false, delay:0, crossover:90
};
export type Setup = typeof initialSetup;

// Simplified horizontal slice. One rear-wall image source, plus a broad
// speaker resonance. The two crossover branches share a common phase.
export function virtualResponse(s:Setup,eq:EqFilter,profile:RoomTarget=0) {
  const room=venues[s.venue];
  const depth=room.depth*s.micY/100;
  const path=(x:number,reflected=false)=>Math.hypot((s.micX-x)*room.width/100,
    (reflected?2*room.depth-depth:depth)-2);
  const main=path(s.mainX), sub=path(s.subX);
  const offset=(main-sub)*1000/343;
  function at(hz:number,setup:Setup) {
    const ratio=(hz/setup.crossover)**4;
    let re=0,im=0;
    function add(distance:number,weight:number,delay:number) {
      const phase=-2*Math.PI*hz*(distance/343+delay/1000);
      re+=Math.cos(phase)*weight*10/distance;
      im+=Math.sin(phase)*weight*10/distance;
    }
    for(const bounce of [false,true]){
      const scale=(bounce?room.reflection:1)/(1+ratio);
      add(path(s.mainX,bounce),scale*ratio,0);
      add(path(s.subX,bounce),scale*(setup.invert?-1:1),setup.delay);
    }
    const peak=6*Math.exp(-(Math.log2(hz/room.peak)**2)/.19);
    return setup.gain+peak+20*Math.log10(Math.max(1e-5,Math.hypot(re,im)));
  }
  const points=Array.from({length:481},(_,i)=>({hz:20*1000**(i/480),phase:0,db:0}));
  const original:Trace={name:'Original',points:points.map(p=>({...p,db:at(p.hz,initialSetup)}))};
  const target:Trace={name:'Target',points:points.map(p=>({...p,db:targetLevel(p.hz,profile)}))};
  const predicted:Trace={name:'Predicted',points:points.map(p=>({...p,db:at(p.hz,s)+filterMagnitude(p.hz,eq,48000)}))};
  const error=(t:Trace)=>Math.sqrt(t.points.reduce((a,p,i)=>a+(p.db-target.points[i].db)**2,0)/points.length);
  return {original,target,predicted,offset,main,sub,before:error(original),after:error(predicted)};
}

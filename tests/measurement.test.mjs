import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { transferTrace, phaseAlignment, crossover, eqSuggestions, parseTrace, ringingTone } from '../src/audio/systemAnalysis.ts';
import { emptyBlock, logBlock, energyDb } from '../src/audio/showLog.ts';

const rate = 48000;
function noise(length) {
  let seed = 192;
  return Float32Array.from({length}, () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return (seed / 2**32 - .5) * .5;
  });
}
test('dual-channel transfer recovers signed delay, level and original phase', () => {
  const reference = noise(rate);
  for (const lag of [173, -260]) {
    const measured = reference.map((_,i) => .5 * (reference[i-lag] || 0));
    const result = transferTrace(reference,measured,rate,'fixture');
    assert.equal(result.delayMs,lag/rate*1000);
    const bin = result.points.find(p=>p.hz>900);
    assert.ok(Math.abs(bin.db+6.0206)<.001);
    assert.ok(Math.cos((bin.phase+360*bin.hz*lag/rate)*Math.PI/180)>.999);
  }
  assert.throws(()=>transferTrace(reference,new Float32Array(rate),rate,'silence'),/ambiguous/);
  const sine=Float32Array.from({length:rate},(_,i)=>Math.sin(i*2*Math.PI*1000/rate));
  assert.throws(()=>transferTrace(sine,sine,rate,'periodic'),/ambiguous/);
});
test('trace alignment identifies delayed inverted sub and scores a crossover in the overlap',()=>{
  const points=Array.from({length:250},(_,i)=>({hz:20*1000**(i/249),db:0,phase:0}));
  const sub={name:'sub',points:points.map(p=>({...p,phase:180-360*p.hz*.003,db:-10*Math.log10(1+(p.hz/165)**4)}))};
  const main={name:'main',points:points.map(p=>({...p,db:-10*Math.log10(1+(52/p.hz)**4)}))};
  const fit=phaseAlignment(sub,main,80);
  assert.ok(Math.abs(fit.delay+3)<.06 && fit.invert && fit.score>.99);
  const xo=crossover(sub,main);
  assert.ok(xo.hz>=63 && xo.hz<=125 && xo.ripple<3);
  assert.equal(phaseAlignment(sub,{name:'no overlap',points:points.filter(p=>p.hz>500)},80),null);
});
test('a low-pass sub can be timed against its full-range reference',()=>{
  const ref = noise(rate);
  let first = 0, second = 0;
  const mic = ref.map((_, i) => {
    first += .012 * ((ref[i-200] || 0) - first);
    second += .012 * (first - second);
    return second;
  });
  const result = transferTrace(ref,mic,rate,'sub');
  // The acoustic arrival includes the group delay of the two low-pass sections.
  assert.ok(result.delayMs > 4 && result.delayMs < 9);
  assert.ok(result.correlation > .5);
});
test('text import, peak cuts and narrow tone detection',()=>{
  const trace=parseTrace('* exported REW trace\n'+Array.from({length:200},(_,i)=>{
    const hz=25*700**(i/199);
    return [hz,8*Math.exp(-(Math.log2(hz/600)**2)/.05),0].join(', ');
  }).join('\n'),'room');
  const [filter]=eqSuggestions(trace);
  assert.ok(Math.abs(filter.hz-600)<25 && filter.gain===-6 && filter.q>1);
  assert.throws(()=>parseTrace('20,0\n30,1','bad'));
  const bins=new Float32Array(4096).fill(-90); bins[200]=-21;
  assert.equal(ringingTone(bins,rate/8192).hz,200*rate/8192);
  assert.equal(ringingTone(bins,rate/8192).cut,3);
  assert.equal(ringingTone(new Float32Array(4096).fill(-35),rate/8192),null);
});
const source=readFileSync(new URL('../public/measurement-processor.js',import.meta.url),'utf8');
function meterTone(hz) {
  let Processor;
  const blocks=[];
  vm.runInNewContext(source,{sampleRate:rate,currentFrame:0,AudioWorkletProcessor:class {port={postMessage:block=>blocks.push(block)}},registerProcessor:(_,type)=>{Processor=type;}});
  const processor=new Processor();
  const out=new Float32Array(128);
  for(let p=0;p<rate;p+=128){
    const wave=Float32Array.from({length:128},(_,i)=>.5*Math.sin(2*Math.PI*hz*(p+i)/rate));
    processor.process([[wave]],[[out]]);
  }
  return blocks.at(-1);
}
test('meter normalizes at 1 kHz and distinguishes A, C and Z at 100 Hz',()=>{
  const ref=meterTone(1000), bass=meterTone(100);
  for(const e of ref.energy) assert.ok(Math.abs(energyDb(e,ref.samples)+9.03)<.04);
  assert.ok(Math.abs(20*Math.log10(ref.peaks[2])+6.02)<.01);
  const diff=i=>10*Math.log10(bass.energy[i]/bass.energy[2]);
  assert.ok(Math.abs(diff(0)+19.15)<.1 && Math.abs(diff(1)+.30)<.1);
});
test('twelve-hour logging accumulates sample energy and peak hold, using one row per minute',()=>{
  const show={...emptyBlock(),minutes:[],rate,started:0,ended:0};
  const block={energy:[120,120,120],peaks:[.2,.2,.2],samples:rate/4,clipped:false};
  for(let i=0;i<12*3600*4;i++)logBlock(show,block,i*250);
  assert.equal(show.minutes.length,720);
  assert.equal(show.samples/rate,43200);
  assert.equal(energyDb(show.energy[0],show.samples),-20);
  assert.equal(show.peaks[0],.2);
});


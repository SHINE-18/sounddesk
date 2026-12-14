import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { groupDelay, transferTrace, phaseAlignment, crossover, eqSuggestions, eqFir, filterMagnitude, impulseWav, modelEq, parseTrace, ringingTone } from '../src/audio/systemAnalysis.ts';
import { emptyBlock, logBlock, energyDb, showCsv } from '../src/audio/showLog.ts';
import { analyzeImpulse, exampleImpulse, impulseOnset } from '../src/audio/roomImpulse.ts';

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

test('EQ model preserves a narrow null and exports a symmetric, correctly scaled FIR WAV', () => {
  const points = Array.from({ length: 321 }, (_, index) => {
    const hz = 60 * 250 ** (index / 320);
    const db = -Math.log2(hz / 1000) +
      8 * Math.exp(-(Math.log2(hz / 430) ** 2) / 0.08) -
      15 * Math.exp(-(Math.log2(hz / 1700) ** 2) / 0.003);
    return { hz, db, phase: 0 };
  });
  const model = modelEq({ name: 'tuning fixture', points }, -1, 75, 12000);
  assert.equal(model.filters.length, 1);
  const [filter] = model.filters;
  assert.ok(Math.abs(filter.hz - 430) < 20);
  assert.ok(Math.abs(filterMagnitude(filter.hz, filter, rate) - filter.gain) < 1e-8);
  const taps = eqFir([filter], 4097, rate);
  const mid = Math.floor(taps.length / 2);
  const response = taps.reduce((sum, value, index) =>
    sum + value * Math.cos(2 * Math.PI * (index - mid) * filter.hz / rate), 0);
  assert.ok(Math.abs(20 * Math.log10(Math.abs(response)) - filter.gain) < 0.1);
  assert.ok(taps.every((value, index) => Math.abs(value - taps[taps.length - index - 1]) < 1e-9));
  const wav = new DataView(impulseWav(taps, rate));
  assert.equal(wav.getUint16(20, true), 3);
  assert.equal(wav.getUint32(24, true), rate);
  assert.equal(wav.getUint32(40, true), taps.length * 4);
  assert.equal(wav.getFloat32(44 + mid * 4, true), taps[mid]);
});

test('room decay estimates extrapolate a known tail and reject missing measurement data', () => {
  const samples = new Float32Array(rate * 3);
  samples.set(exampleImpulse(rate), rate / 10);
  assert.equal(impulseOnset(samples), rate / 10);
  const result = analyzeImpulse(samples, rate);
  for (const value of [result.edt, result.t20, result.t30]) assert.ok(Math.abs(value - 1.1) < 0.04);
  assert.ok(result.c80 > result.c50);
  assert.throws(() => analyzeImpulse(new Float32Array(rate), rate), /silent/);
  assert.throws(() => analyzeImpulse(samples, rate, samples.length - 128), /250 ms/);
  const noise = new Float32Array(rate).fill(0.2);
  assert.equal(analyzeImpulse(noise, rate).t20, null);
});

test('show CSV exports captured minute duration and calibrated energy levels', () => {
  const show = { ...emptyBlock(), started: 0, ended: 0, rate, offset: 100, minutes: [], title: 'Fixture', source: 'Fixture input' };
  logBlock(show, { samples: rate / 4, energy: [120, 120, 120], peaks: [0.2, 0.2, 0.2], clipped: false }, 60500);
  assert.equal(showCsv(show), 'Minute start (UTC),Captured seconds,LAeq (dB SPL),LCeq (dB SPL),LZeq (dB SPL)\r\n1970-01-01T00:01:00.000Z,0.250,80.00,80.00,80.00');
});


test('coherence preserves unreliable bins separately from alignment points',()=>{
  const reference=noise(rate);
  const clean=transferTrace(reference,reference,rate,'clean');
  assert.ok(clean.coherence.every(p=>Math.abs(1-p.value)<1e-9));
  const noisy=reference.map((x,i)=>x+reference[(i+13719)%rate]);
  const measured=transferTrace(reference,noisy,rate,'noisy');
  assert.ok(measured.coherence.some(p=>p.value<.55));
  assert.ok(measured.coherence.every(p=>p.value>=0 && p.value<=1));
  assert.deepEqual(measured.points.map(p=>p.hz),measured.coherence.filter(p=>p.value>=.55).map(p=>p.hz));
  const short=noise(8192);
  assert.throws(()=>transferTrace(short,short,16000,'short'),/longer stereo/);
});

test('group delay retains a known long arrival across phase wraps',()=>{
  const points=Array.from({length:30},(_,i)=>({hz:200+i*15,db:0,phase:(-360*(200+i*15)*.081)%360}));
  const delays=groupDelay({points,delayMs:80,name:'test'});
  assert.equal(delays.length,29);
  assert.ok(delays.every(d=>Math.abs(d.ms-81)<1e-7));
});

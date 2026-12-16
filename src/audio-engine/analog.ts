import type { Kit, Clip } from './sessions';
import { soundDeskAudio } from './audioEngine';
import { buildSyntheticStemBuffer } from './multitrackEngine';

import { defaults as neutral, type Strip } from './practice';
export { neutral, type Strip };
export const names = ['Drums','Bass','Keys'];

export type Band = [BiquadFilterType, number, number, number];
export function settings(s: Strip): Band[] {
  return [['lowshelf',100,s.low,1], ['peaking',s.frequency,s.mid,s.q], ['highshelf',10000,s.high,1]];
}

// Measure the target response with the same Web Audio filters as playback.
let preview: OfflineAudioContext | undefined;
export function response(bands: Band[], bypass: boolean, rate: number) {
  const frequencies = Float32Array.from({length:361}, (_,i) => 20*1000**(i/360));
  const db = new Float32Array(frequencies.length);
  if (bypass) return db;
  if (preview?.sampleRate !== rate) preview = new OfflineAudioContext(1,1,rate);
  const mag = new Float32Array(db.length), phase = new Float32Array(db.length);
  const filter = preview.createBiquadFilter();
  for (const [type,hz,gain,q] of bands) {
    filter.type = type;
    filter.frequency.value = hz;
    filter.gain.value = gain;
    filter.Q.value = q;
    filter.getFrequencyResponse(frequencies,mag,phase);
    mag.forEach((m,i) => { db[i] += 20*Math.log10(Math.max(m || 0,1e-6)); });
  }
  return db;
}

const trio = new WeakMap<AudioContext, Promise<AudioBuffer[]>>();
function trioBuffers(ctx:AudioContext) {
  const cached=trio.get(ctx);
  if(cached) return cached;
  const loading=Promise.all(['drums','bass','keys'].map(async instrument=>{
    const res=await fetch('/assets/practice/'+instrument+'.wav');
    if(!res.ok) throw Error('Missing practice track');
    return ctx.decodeAudioData(await res.arrayBuffer());
  })).catch(error=>{trio.delete(ctx);throw error;});
  trio.set(ctx,loading);
  return loading;
}

export async function practiceBuffers(ctx:AudioContext,kit:Kit,clips:(Clip|null)[]) {
  const band=kit==='trio' && clips.some(c=>!c)?await trioBuffers(ctx):null;
  const roles=[['kick','snare'],['bass'],['keys']] as const;
  return roles.map((group,i)=>{
    const clip=clips[i];
    if(clip) return [clip.buffer];
    if(band) return [band[i]];
    return group.map(role=>buildSyntheticStemBuffer(ctx,role,16*60/88));
  });
}

export function makeLoop(ctx: AudioContext, buffers:AudioBuffer[][]) {
  const output = ctx.createGain();
  output.gain.value = .28;
  const quiz = ctx.createBiquadFilter();
  quiz.type = 'peaking';
  quiz.Q.value = 1.3;
  output.connect(quiz);
  const channels = buffers.map(group => {
    const gain = ctx.createGain(), meter = ctx.createAnalyser();
    meter.fftSize = 4096;
    const filters = settings(neutral).map(([type]) => {
      const node = ctx.createBiquadFilter();
      node.type = type;
      return node;
    });
    const pan = ctx.createStereoPanner(), level = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();
    compressor.knee.value = 0;
    gain.connect(meter).connect(filters[0]).connect(filters[1]).connect(filters[2]).connect(compressor).connect(pan).connect(level).connect(output);
    const sources = group.map(buffer => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      return source;
    });
    return { gain,meter,filters,pan,level,sources,compressor };
  });
  const samples = new Float32Array(4096);

  let started = false;
  return {
    update(strips: Strip[], question?:{frequency:number;gain:number}) {
      const solo = strips.some(s => s.solo);
      const set = (p:AudioParam,v:number) => {
        if (started) p.setTargetAtTime(v,ctx.currentTime,.012);
        else p.value = v;
      };
      set(quiz.frequency,question?.frequency ?? 1000);
      set(quiz.gain,question?.gain ?? 0);
      channels.forEach((ch,i) => {
        const s = strips[i];
        set(ch.gain.gain,10**(s.gain/20));
        settings(s).forEach(([,hz,gain,q],j) => {
          set(ch.filters[j].frequency,hz);
          set(ch.filters[j].gain,s.bypass ? 0 : gain);
          set(ch.filters[j].Q,q);
        });
        set(ch.compressor.threshold,s.threshold);
        set(ch.compressor.ratio,s.compress ? s.ratio : 1);
        set(ch.compressor.attack,s.attack/1000);
        set(ch.compressor.release,s.release/1000);
        set(ch.pan.pan,s.pan/100);
        set(ch.level.gain,s.mute || (solo && !s.solo) || s.level === -60 ? 0 : 10**(s.level/20));
      });
      if (!started) {
        quiz.connect(soundDeskAudio.getMasterInput());
        const when = ctx.currentTime+.03;
        channels.forEach(ch => ch.sources.forEach(source => source.start(when)));
        started = true;
      }
    },
    reduction() { return channels.map(ch => -ch.compressor.reduction); },
    peaks() {
      return channels.map(ch => {
        ch.meter.getFloatTimeDomainData(samples);
        let peak = 0;
        for (const sample of samples) peak = Math.max(peak,Math.abs(sample));
        return 20*Math.log10(peak);
      });
    },
    stop() {
      channels.forEach(ch => ch.sources.forEach(source => source.stop()));
      quiz.disconnect();
      output.disconnect();
    }
  };
}

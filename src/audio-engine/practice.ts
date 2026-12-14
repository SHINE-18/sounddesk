export const defaults = {
  gain:0, high:0, mid:0, frequency:1000, q:1, low:0, pan:0, level:-6,
  mute:false, solo:false, bypass:false,
  compress:false, threshold:-24, ratio:4, attack:15, release:180
};
export type Strip = typeof defaults;
export const limits = {
  gain:[-24,24], high:[-12,12], mid:[-12,12], frequency:[120,8000], q:[.3,6],
  low:[-12,12], pan:[-100,100], level:[-60,6],
  threshold:[-60,0], ratio:[1,20], attack:[1,100], release:[20,1000]
} as const;

export function validMix(value:unknown): value is Strip[] {
  return Array.isArray(value) && value.length===3 && value.every(strip =>
    strip && Object.entries(defaults).every(([key,initial])=>{
      const v = strip[key];
      if(typeof initial==='boolean') return typeof v==='boolean';
      const [lo,hi] = limits[key as keyof typeof limits];
      return Number.isFinite(v) && v>=lo && v<=hi;
    })
  );
}

export function gainResult(peak:number) {
  if (peak>=0) return 'Over 0 dBFS. Lower Gain to avoid clipping.';
  if (peak>-6) return 'Too hot. Lower Gain for more headroom.';
  if (peak< -12) return 'Too quiet. Raise Gain and check again.';
  return 'Good level. You left at least 6 dB of headroom.';
}

export function compressedLevel(input:number,threshold:number,ratio:number) {
  return input<=threshold ? input : threshold+(input-threshold)/ratio;
}

export const choices = [100,400,3000];
export function newQuestion() {
  return {frequency:choices[Math.floor(Math.random()*choices.length)], gain:Math.random()<.5?-9:9};
}

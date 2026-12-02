import type { EqSnapshot } from '../data/instruments';

export const eqBands = [
  { id: 'HP', name: 'High pass', frequency: 'hpf', gain: null, q: null, color: '#edb65f' },
  { id: '1', name: 'Low mid', frequency: 'mudF', gain: 'mudG', q: 'mudQ', color: '#72d5b9' },
  { id: '2', name: 'High mid', frequency: 'harshF', gain: 'harshG', q: 'harshQ', color: '#78b6ff' },
  { id: 'S', name: 'Shelf', frequency: 'airF', gain: 'airG', q: null, color: '#c29bf1' }
] as const;

// Used by the audition nodes and the silent response graph. Web Audio high-pass
// Q is expressed in dB; -3.01 dB gives the Butterworth Q of 1/sqrt(2).
export function filterSettings(p: EqSnapshot, lowShelf: boolean, bypass: boolean) {
  return eqBands.map((b, index) => ({
    type: (['highpass', 'peaking', 'peaking', lowShelf ? 'lowshelf' : 'highshelf'] as BiquadFilterType[])[index],
    frequency: index === 0 && (bypass || p.hpf <= 20) ? 0 : p[b.frequency],
    gain: b.gain && !bypass ? p[b.gain] : 0,
    q: b.q ? p[b.q] : index === 0 ? -3.0103 : 1
  }));
}

export function eqResponse(ctx: OfflineAudioContext, p: EqSnapshot, lowShelf: boolean, bypass: boolean, frequencies: Float32Array<ArrayBuffer>) {
  const combined = new Float32Array(frequencies.length);
  const phase = new Float32Array(frequencies.length);
  const bands = filterSettings(p, lowShelf, bypass).map(setting => {
    const node = ctx.createBiquadFilter();
    node.type = setting.type;
    node.frequency.value = setting.frequency;
    node.gain.value = setting.gain;
    node.Q.value = setting.q;
    const magnitude = new Float32Array(frequencies.length);
    node.getFrequencyResponse(frequencies, magnitude, phase);
    for (let i = 0; i < magnitude.length; i++) {
      magnitude[i] = 20*Math.log10(Math.max(1e-8, magnitude[i]));
      combined[i] += magnitude[i];
    }
    return magnitude;
  });
  return { combined, bands };
}


import { targetLevel, type RoomTarget } from './roomTarget.ts';
export interface Point { hz: number; db: number; phase: number }
export interface Trace { name: string; points: Point[]; delayMs?: number; correlation?: number; coherence?: { hz:number; value:number }[] }
export interface EqFilter { hz: number; gain: number; q: number }
const tau = 2 * Math.PI;
export const frequencyLabel = (hz: number) => hz >= 1000 ? `${+(hz / 1000).toFixed(2)}k` : String(Math.round(hz));
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const wrap = (deg: number) => ((deg + 180) % 360 + 360) % 360 - 180;

export function parseTrace(text: string, name: string): Trace {
  const points: Point[] = [];
  for (const row of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!/^\s*[+\-\d.]/.test(row)) continue;
    const [hz, db, phase] = row.trim().split(/[,;\s]+/).map(Number);
    if (![hz, db, phase].every(Number.isFinite) || hz <= 0 || Math.abs(db) > 300)
      throw Error('Each measurement row needs frequency in Hz, magnitude in dB and phase in degrees.');
    points.push({ hz, db, phase });
  }
  points.sort((a, b) => a.hz - b.hz);
  if (points.length < 8 || points.some((p, i) => i > 0 && p.hz === points[i - 1].hz))
    throw Error('Supply at least eight distinct frequency rows with magnitude and phase.');
  return { name, points };
}

// Radix-2 FFT, in place. Inverse transforms include 1/N normalization.
function fft(re: Float64Array, im: Float64Array, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let span = 2; span <= n; span *= 2) {
    const angle = (inverse ? tau : -tau) / span;
    const cs = Math.cos(angle), sn = Math.sin(angle);
    for (let base = 0; base < n; base += span) {
      let c = 1, s = 0;
      for (let i = base; i < base + span / 2; i++) {
        const j = i + span / 2, r = re[j] * c - im[j] * s, v = re[j] * s + im[j] * c;
        re[j] = re[i] - r; im[j] = im[i] - v;
        re[i] += r; im[i] += v;
        const next = c * cs - s * sn;
        s = s * cs + c * sn; c = next;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

export function transferTrace(ref: Float32Array, mic: Float32Array, rate: number, name: string): Trace {
  const length = Math.min(ref.length, mic.length);
  if (length < rate * 0.5) throw Error('Capture at least half a second of simultaneous broadband signal.');
  const count = Math.min(length, 2 ** Math.ceil(Math.log2(rate * 0.32)));
  const n = 2 ** Math.ceil(Math.log2(count * 2));
  const r = new Float64Array(n), m = new Float64Array(n), ri = new Float64Array(n), mi = new Float64Array(n);
  let energyR = 0, energyM = 0;
  const start = Math.floor((length - count) / 2);
  for (let i = 0; i < count; i++) {
    r[i] = ref[i + start]; m[i] = mic[i + start];
    energyR += r[i] ** 2; energyM += m[i] ** 2;
  }
  fft(r, ri); fft(m, mi);
  // Restrict the delay search to the occupied measurement band. A subwoofer
  // can remove nearly all the high-frequency energy in a full-range reference.
  const spectralEnergy = new Float64Array(n / 2);
  let measuredPower = 0;
  for (let k = 1; k < n / 2; k++) {
    spectralEnergy[k] = m[k] ** 2 + mi[k] ** 2;
    measuredPower += spectralEnergy[k];
  }
  let highBin = 1, cumulative = spectralEnergy[1];
  while (highBin < n / 2 - 1 && cumulative < measuredPower * 0.99) cumulative += spectralEnergy[++highBin];
  const bandLimited = highBin < n / 8;
  if (bandLimited) { energyM = 0; energyR = 0; }
  for (let i = 0; i < n; i++) {
    if (bandLimited) {
      const bin = Math.min(i, n - i);
      if (!bin || bin > highBin) { m[i] = 0; mi[i] = 0; continue; }
      energyR += (r[i] ** 2 + ri[i] ** 2) / n;
      energyM += (m[i] ** 2 + mi[i] ** 2) / n;
    }
    const real = m[i] * r[i] + mi[i] * ri[i];
    mi[i] = mi[i] * r[i] - m[i] * ri[i]; m[i] = real;
  }
  fft(m, mi, true);
  const limit = Math.floor(rate * 0.1);
  let best = 0, lag = 0, rival = 0;
  for (let i = -limit; i <= limit; i++) {
    const amp = Math.abs(m[(n + i) % n]);
    if (amp > best) { best = amp; lag = i; }
  }
  const mainLobe = Math.max(rate * 0.002, n / highBin);
  for (let i = -limit; i <= limit; i++)
    if (Math.abs(i - lag) > mainLobe) rival = Math.max(rival, Math.abs(m[(n + i) % n]));
  const correlation = best / Math.sqrt(energyR * energyM);
  if (!(correlation > 0.12) || rival > best * 0.94)
    throw Error('Delay is ambiguous. Check channel order and use a shared broadband reference with more signal.');
  const size = 8192, half = size / 2;
  const power = new Float64Array(half), micPower = new Float64Array(half);
  const crossR = new Float64Array(half), crossI = new Float64Array(half);
  const xr = new Float64Array(size), xi = new Float64Array(size), yr = new Float64Array(size), yi = new Float64Array(size);
  let windows = 0;
  for (let pos = Math.max(0, -lag); pos + size + Math.max(lag, 0) <= length; pos += half) {
    windows++;
    xi.fill(0); yi.fill(0);
    for (let i = 0; i < size; i++) {
      const w = 0.5 - 0.5 * Math.cos(tau * i / size);
      xr[i] = ref[pos + i] * w; yr[i] = mic[pos + lag + i] * w;
    }
    fft(xr, xi); fft(yr, yi);
    for (let k = 1; k < half; k++) {
      power[k] += xr[k] ** 2 + xi[k] ** 2;
      micPower[k] += yr[k] ** 2 + yi[k] ** 2;
      crossR[k] += yr[k] * xr[k] + yi[k] * xi[k];
      crossI[k] += yi[k] * xr[k] - yr[k] * xi[k];
    }
  }
  // A single FFT pair always gives unit coherence, even for unrelated inputs.
  if (windows < 2) throw Error('Use a longer stereo recording for coherence. Capture at least two seconds.');
  const coherence: NonNullable<Trace['coherence']> = [];
  const points: Point[] = [], floor = Math.max(...power) * 1e-7;
  for (let k = 1; k < half; k++) {
    const hz = k * rate / size, mag = Math.hypot(crossR[k], crossI[k]);
    if (hz < 20 || hz > 20000 || power[k] <= floor || !micPower[k]) continue;
    const value = Math.min(1, mag ** 2 / (power[k] * micPower[k]));
    // Show unreliable bins on the quality plot but exclude them from alignment and EQ.
    coherence.push({hz,value});
    if (value < 0.55) continue;
    points.push({ hz, db: 20 * Math.log10(mag / power[k]), phase: wrap(Math.atan2(crossI[k], crossR[k]) * 180 / Math.PI - 360 * hz * lag / rate) });
  }
  if (points.length < 8) throw Error('Too few coherent frequency bins. Use a broadband reference.');
  return { name, points, delayMs: 1000 * lag / rate, correlation, coherence };
}

function interpolate(trace: Trace, hz: number) {
  const p = trace.points;
  if (hz < p[0].hz || hz > p[p.length - 1].hz) return null;
  let lo = 0, hi = p.length - 1;
  while (hi - lo > 1) { const mid = (hi + lo) >> 1; if (p[mid].hz <= hz) lo = mid; else hi = mid; }
  const a = p[lo], b = p[hi];
  if (b.hz / a.hz > 1.45 && hz !== a.hz && hz !== b.hz) return null;
  const t = (hz - a.hz) / (b.hz - a.hz);
  return { hz, db: a.db + t * (b.db - a.db), phase: a.phase + t * wrap(b.phase - a.phase) };
}

export function phaseAlignment(sub: Trace, main: Trace, hz: number) {
  const band = Array.from({ length: 25 }, (_, i) => {
    const f = hz * 2 ** ((i - 12) / 24), a = interpolate(sub, f), b = interpolate(main, f);
    if (!a || !b) return null;
    return { hz: f, angle: (a.phase - b.phase) * Math.PI / 180, weight: 10 ** (-Math.abs(a.db - b.db) / 20) };
  }).filter(p => p !== null);
  if (band.length < 20) return null;
  let delay = 0, invert = false, score = -Infinity;
  for (let step = -400; step <= 400; step++) {
    const ms = step / 20;
    let sum = 0, weights = 0;
    for (const p of band) {
      sum += p.weight * Math.cos(p.angle - tau * p.hz * ms / 1000); weights += p.weight;
    }
    const fit = Math.abs(sum) / weights;
    if (fit > score + 1e-9 || (Math.abs(fit - score) < 1e-9 && Math.abs(ms) < Math.abs(delay))) {
      delay = ms; invert = sum < 0; score = fit;
    }
  }
  return { delay, invert, score };
}

export function crossover(sub: Trace, main: Trace) {
  let best: { hz: number; ripple: number; delay: number; invert: boolean } | null = null;
  for (const hz of [50, 56, 63, 71, 80, 90, 100, 112, 125, 140, 160]) {
    const fit = phaseAlignment(sub, main, hz);
    const a = interpolate(sub, hz), b = interpolate(main, hz);
    if (!fit || fit.score < 0.65 || !a || !b || Math.abs(a.db - b.db) > 10) continue;
    const levels: number[] = [];
    for (let i = -12; i <= 12; i++) {
      const f = hz * 2 ** (i / 12), s = interpolate(sub, f), m = interpolate(main, f);
      if (!s || !m) break;
      // A matched LR4 pair shares phase; HP/LP amplitudes are complementary.
      const ratio = (f / hz) ** 4, low = 10 ** (s.db / 20) / (1 + ratio), high = 10 ** (m.db / 20) * ratio / (1 + ratio);
      const phase = (s.phase - m.phase) * Math.PI / 180 - tau * f * fit.delay / 1000 + (fit.invert ? Math.PI : 0);
      levels.push(20 * Math.log10(Math.max(1e-10, Math.hypot(high + low * Math.cos(phase), low * Math.sin(phase)))));
    }
    if (levels.length < 25) continue;
    const ripple = Math.max(...levels) - Math.min(...levels);
    if (!best || ripple < best.ripple) best = { hz, ripple, delay: fit.delay, invert: fit.invert };
  }
  return best;
}

export function eqSuggestions(trace: Trace) {
  const bands: { hz: number; db: number }[] = [];
  for (let hz = 30; hz <= 16000; hz *= 2 ** (1 / 12)) {
    const p = interpolate(trace, hz);
    if (p) bands.push(p);
  }
  const target = median(bands.map(p => p.db)), results: EqFilter[] = [];
  const peaks = bands.filter((p, i) => i > 0 && i + 1 < bands.length && p.db >= bands[i-1].db && p.db > bands[i+1].db && p.db - target >= 3);
  for (const p of peaks.sort((a, b) => b.db - a.db)) {
    if (results.some(r => Math.abs(Math.log2(r.hz / p.hz)) < 0.4)) continue;
    let lo = bands.indexOf(p), hi = lo;
    const half = (p.db + target) / 2;
    while (lo > 0 && bands[lo].db > half) lo--;
    while (hi + 1 < bands.length && bands[hi].db > half) hi++;
    results.push({ hz: Math.round(p.hz), gain: -Math.min(6, Math.round(p.db - target)), q: Math.min(10, Math.max(0.5, p.hz / (bands[hi].hz - bands[lo].hz))) });
    if (results.length === 4) break;
  }
  return results;
}

export function modelEq(trace: Trace, tilt: RoomTarget, low: number, high: number) {
  if ((tilt !== 'worship' && !Number.isFinite(tilt)) || !Number.isFinite(low) || !Number.isFinite(high) || low < 20 || high > 20000 || low >= high || trace.points.length < 3) return null;
  const range = trace.points.filter(point => point.hz >= low && point.hz <= high);
  const tiltAt = (hz: number) => targetLevel(hz,tilt);
  const readings: Point[] = [];
  for (let hz = low; hz <= high; hz *= 2 ** (1 / 12)) {
    const point = interpolate(trace, hz);
    if (point) readings.push(point);
  }
  if (readings.length < 8 || range.length < 3) return null;
  const anchor = median(readings.map(p => p.db - tiltAt(p.hz)));
  const target = (hz: number) => anchor + tiltAt(hz);
  const residual = { ...trace, points: range.map(p => ({ ...p, db: p.db - target(p.hz) })) };
  const filters = eqSuggestions(residual).filter(filter => filter.hz >= low && filter.hz <= high);
  return { target, filters, readings };
}

export function filterMagnitude(hz: number, filter: EqFilter, rate: number) {
  const a = 10 ** (filter.gain / 40);
  const omega = tau * filter.hz / rate;
  const alpha = Math.sin(omega) / (2 * filter.q);
  const middle = -2 * Math.cos(omega);
  const angle = tau * hz / rate;
  const real = 2 * Math.cos(angle) + middle;
  const imaginary = 2 * alpha * Math.sin(angle);
  return 20 * Math.log10(Math.hypot(real, imaginary * a) / Math.hypot(real, imaginary / a));
}

export function eqFir(filters: EqFilter[], taps: number, rate: number) {
  if (!Number.isInteger(taps) || taps < 3 || taps % 2 !== 1 || !Number.isFinite(rate) || rate <= 0 ||
      filters.some(p => !Number.isFinite(p.hz) || p.hz <= 0 || p.hz >= rate / 2 ||
        !Number.isFinite(p.gain) || !Number.isFinite(p.q) || p.q <= 0)) {
    throw Error('Use an odd tap count and valid filters below half the sample rate.');
  }
  const size = 2 ** Math.ceil(Math.log2(taps * 4));
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  for (let bin = 0; bin <= size / 2; bin++) {
    const hz = bin * rate / size;
    const db = filters.reduce((sum, filter) => sum + filterMagnitude(hz, filter, rate), 0);
    real[bin] = 10 ** (db / 20);
    if (bin > 0 && bin < size / 2) real[size - bin] = real[bin];
  }
  fft(real, imaginary, true);
  const center = (taps - 1) / 2;
  return Float32Array.from({ length: taps }, (_, index) => {
    const window = 0.5 - 0.5 * Math.cos(tau * index / (taps - 1));
    return window * real[(size + index - center) % size];
  });
}

export function impulseWav(samples: Float32Array, rate: number) {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 4));
  function tag(offset: number, value: string) {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  }
  tag(0, 'RIFF'); view.setUint32(4, view.byteLength - 8, true); tag(8, 'WAVE');
  tag(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 3, true);
  view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 4, true);
  view.setUint16(32, 4, true); view.setUint16(34, 32, true);
  tag(36, 'data'); view.setUint32(40, samples.length * 4, true);
  samples.forEach((sample, index) => view.setFloat32(44 + index * 4, sample, true));
  return view.buffer;
}

export interface Ring { hz: number; cut: number; q: number; prominence: number }
export function ringingTone(bins: Float32Array, binHz: number): Ring | null {
  let peak = 0, best = 0;
  for (let i = Math.max(5, Math.ceil(80 / binHz)); i < Math.min(bins.length - 5, 10000 / binHz); i++) {
    if (bins[i] < -65 || bins[i] < bins[i-1] || bins[i] <= bins[i+1]) continue;
    const shoulder = Math.min(i - 1, bins.length - i - 1, Math.max(4, Math.round(i * 0.035)));
    const prominence = bins[i] - Math.max(-100, bins[i-shoulder], bins[i+shoulder]);
    if (prominence > 12 && prominence > best) { best = prominence; peak = i; }
  }
  if (!peak) return null;
  let lo = peak, hi = peak;
  while (lo > 0 && bins[lo] >= bins[peak] - 3) lo--;
  while (hi < bins.length-1 && bins[hi] >= bins[peak] - 3) hi++;
  return {
    hz: peak * binHz, prominence: best,
    cut: Math.min(3, Math.max(1.5, Math.round(best / 4) / 2)),
    q: Math.max(5, Math.min(12, Math.round(peak / (hi-lo))))
  };
}


// Estimate the phase slope between adjacent frequencies. Remove the known
// bulk arrival before unwrapping so long paths survive phase wraps.
export function groupDelay(trace:Trace) {
  const arrival=trace.delayMs ?? 0;
  const result:{hz:number;ms:number}[]=[];
  for(let i=1;i<trace.points.length;i++) {
    const a=trace.points[i-1],b=trace.points[i],df=b.hz-a.hz;
    if(df<=0 || b.hz/a.hz>1.45) continue;
    const residual=wrap(b.phase-a.phase+360*df*arrival/1000);
    result.push({hz:(a.hz+b.hz)/2,ms:arrival-residual*1000/(360*df)});
  }
  return result;
}

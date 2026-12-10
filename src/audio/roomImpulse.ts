const dbEnergy = (energy: number) => 10 * Math.log10(energy);

export function impulseOnset(samples: Float32Array) {
  const peak = samples.reduce((value, sample) => Math.max(value, Math.abs(sample)), 0);
  if (!peak) throw Error('The impulse file is silent.');
  return samples.findIndex(sample => Math.abs(sample) >= peak * 0.12);
}

export function analyzeImpulse(samples: Float32Array, rate: number, start = impulseOnset(samples)) {
  if (!Number.isFinite(rate) || rate <= 0 || !Number.isInteger(start) || start < 0 ||
    samples.length - start < rate * 0.25) throw Error('Leave at least 250 ms of decay after the direct arrival.');

  const length = samples.length - start;
  const energy = new Float64Array(length + 1);
  for (let i = length - 1; i >= 0; i--) energy[i] = energy[i + 1] + samples[start + i] ** 2;
  if (!(energy[0] > 0 && Number.isFinite(energy[0]))) throw Error('No usable energy follows the direct arrival.');

  const tail = Math.floor(length * 0.9);
  const noisePower = energy[tail] / (length - tail);
  const noiseEnergy = noisePower * length;
  const floor = noiseEnergy > 0 ? dbEnergy(noiseEnergy / energy[0]) : -Infinity;
  const points = Math.min(length, 801);
  const curve = Array.from({ length: points }, (_, index) => {
    const i = Math.round(index * (length - 1) / (points - 1));
    return { seconds: i / rate, db: dbEnergy(energy[i] / energy[0]) };
  });

  function reverb(upper: number, lower: number) {
    if (lower - floor < 10) return null;
    let n = 0, xSum = 0, ySum = 0, xx = 0, xy = 0, yy = 0;
    const stride = Math.max(1, Math.floor(rate / 1000));
    let reached = false, lastDb = 0;
    for (let i = 0; i < length; i += stride) {
      const db = dbEnergy(energy[i] / energy[0]);
      if (db > upper) continue;
      if (db < lower) { reached = lastDb - db < 3; break; }
      const x = i / rate;
      n++; xSum += x; ySum += db; xx += x * x; xy += x * db; yy += db * db;
      lastDb = db;
    }
    if (!reached || n < 8) return null;
    const covariance = n * xy - xSum * ySum;
    const varianceX = n * xx - xSum ** 2, varianceY = n * yy - ySum ** 2;
    const slope = covariance / varianceX;
    return slope < 0 && covariance ** 2 / (varianceX * varianceY) >= 0.85 ? -60 / slope : null;
  }

  function clarity(seconds: number) {
    const late = energy[Math.round(rate * seconds)];
    const early = energy[0] - late;
    return late > noisePower * length && early > 0 ? dbEnergy(early / late) : null;
  }

  return { curve, edt: reverb(0, -10), t20: reverb(-5, -25), t30: reverb(-5, -35), c50: clarity(0.05), c80: clarity(0.08) };
}

export function exampleImpulse(rate: number) {
  let seed = 4;
  return Float32Array.from({ length: Math.round(rate * 2.5) }, (_, index) => {
    if (index === 0) return 1;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 2 ** 32 - 0.5) * 0.18 * 10 ** (-3 * index / (rate * 1.1));
  });
}

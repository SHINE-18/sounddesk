export interface MeterBlock { energy: number[]; peaks: number[]; samples: number; clipped: boolean }
export interface Minute { at: number; samples: number; energy: number[] }
export interface Show extends MeterBlock {
  title: string; started: number; ended: number; rate: number; offset: number | null;
  source: string; minutes: Minute[];
  microphonePosition?: string;
}
export const energyDb = (energy: number, samples: number) => 10 * Math.log10(energy / samples);
export const peakDb = (peak: number) => 20 * Math.log10(peak);
export const displayDb = (db: number) => Number.isFinite(db) ? db.toFixed(1) : db === -Infinity ? '−∞' : '—';
export const duration = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60].map(n => String(n).padStart(2, '0')).join(':');
export const emptyBlock = (): MeterBlock => ({ energy: [0, 0, 0], peaks: [0, 0, 0], samples: 0, clipped: false });
export function accumulate(total: MeterBlock, block: MeterBlock) {
  total.samples += block.samples;
  total.clipped ||= block.clipped;
  for (let i = 0; i < 3; i++) {
    total.energy[i] += block.energy[i];
    total.peaks[i] = Math.max(total.peaks[i], block.peaks[i]);
  }
}
export function logBlock(show: Show, block: MeterBlock, now: number) {
  accumulate(show, block);
  show.ended = now;
  const at = Math.floor((now - show.started) / 60000);
  let minute = show.minutes.at(-1);
  if (!minute || minute.at !== at) {
    minute = { at, samples: 0, energy: [0, 0, 0] };
    show.minutes.push(minute);
  }
  minute.samples += block.samples;
  block.energy.forEach((value, i) => { minute.energy[i] += value; });
}
export function loadShows(): Show[] {
  try {
    return Object.keys(localStorage).filter(key => key.startsWith('sounddesk.show.')).flatMap(key => {
      try {
        const s = JSON.parse(localStorage.getItem(key) || 'null');
        return s && typeof s.title === 'string' && s.rate > 0 && s.samples > 0 && Array.isArray(s.minutes) && Array.isArray(s.energy) && Array.isArray(s.peaks) ? [s as Show] : [];
      } catch { return []; }
    }).sort((a,b) => b.started-a.started);
  } catch { return []; }
}
export function saveShow(show: Show) { localStorage.setItem('sounddesk.show.' + show.started, JSON.stringify(show)); }

export function showCsv(show: Show) {
  const unit = show.offset === null ? 'dBFS' : 'dB SPL';
  const header = ['Minute start (UTC)', 'Captured seconds', ...['A', 'C', 'Z'].map(weight => `L${weight}eq (${unit})`)];
  const rows = show.minutes.map(minute => [
    new Date(show.started + minute.at * 60000).toISOString(),
    (minute.samples / show.rate).toFixed(3),
    ...minute.energy.map(energy => {
      const value = energyDb(energy, minute.samples) + (show.offset ?? 0);
      return Number.isFinite(value) ? value.toFixed(2) : '';
    }),
  ]);
  return [header, ...rows].map(row => row.join(',')).join('\r\n');
}


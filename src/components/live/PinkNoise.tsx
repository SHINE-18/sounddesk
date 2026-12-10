import { useEffect, useRef, useState } from 'react';
import { fillPinkNoise } from '../../audio/pinkNoise';

export function PinkNoise() {
  const playback = useRef<AudioContext | null>(null);
  const [state, setState] = useState('idle');

  function stop() {
    const context = playback.current;
    playback.current = null;
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  }

  useEffect(() => stop, []);

  async function play() {
    if (playback.current) return;
    setState('starting');
    let context: AudioContext | undefined;
    try {
      context = new AudioContext();
      playback.current = context;
      await context.resume();
      if (playback.current !== context) return;
      const seconds = 12;
      const buffer = context.createBuffer(1, seconds * context.sampleRate, context.sampleRate);
      fillPinkNoise(buffer.getChannelData(0));
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      const now = context.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.08);
      gain.gain.setValueAtTime(0.1, now + seconds - 0.08);
      gain.gain.linearRampToValueAtTime(0, now + seconds);
      source.connect(gain).connect(context.destination);
      source.onended = () => {
        if (playback.current !== context) return;
        stop();
        setState('idle');
      };
      source.start(now);
      setState('playing');
    } catch {
      if (!context || playback.current === context) {
        stop();
        setState('error');
      }
    }
  }

  const active = state === 'playing' || state === 'starting';
  return (
    <section className="lc-panel lc-pad" id="test-signal">
      <h2>Pink noise test signal</h2>
      <p>Turn down your playback system before starting. The signal plays through the system audio output for 12 seconds. Raise the gain at your mixer only as needed.</p>
      <button className="lc-btn" type="button" onClick={() => {
        if (active) { stop(); setState('idle'); }
        else void play();
      }}>{active ? 'Stop pink noise' : 'Play pink noise'}</button>
      {state === 'error' && <p role="alert">Could not start the system audio output.</p>}
      {state === 'playing' && <p role="status">Playing pink noise.</p>}
    </section>
  );
}

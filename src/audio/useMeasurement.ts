import { useEffect, useRef, useState } from 'react';
import { soundDeskAudio } from '../audio-engine/audioEngine';
import { accumulate, emptyBlock, energyDb, loadShows, logBlock, saveShow, type MeterBlock, type Show } from './showLog';
import { ringingTone, type Ring } from './systemAnalysis';

interface Pair { ref: Float32Array; mic: Float32Array; rate: number }
interface Capture { resolve: (pair: Pair) => void; reject: (e: Error) => void; timer: number }
interface Input {
  context: AudioContext;
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  node: AudioWorkletNode;
  analyser: AnalyserNode;
  mute: GainNode;
  onStateChange: () => void;
  name: string;
}

export function useMeasurement() {
  const input = useRef<Input | null>(null), version = useRef(0), pending = useRef<Capture | null>(null);
  const [status, setStatus] = useState<'idle' | 'starting' | 'live'>('idle');
  const [warning, setWarning] = useState(''), [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [offset, setOffset] = useState<number | null>(null), [ring, setRing] = useState<Ring | null>(null);
  const total = useRef(emptyBlock()), latest = useRef<MeterBlock | null>(null);
  const [meter, setMeter] = useState<MeterBlock | null>(null);
  const bins = useRef(new Float32Array(4096)), currentShow = useRef<Show | null>(null);
  const [shows, setShows] = useState<Show[]>(loadShows), history = useRef(shows);
  const [recording, setRecording] = useState(false);
  const persist = () => {
    try { if (currentShow.current) saveShow(currentShow.current); } catch { setWarning('Browser storage is full or unavailable. Print the current report before closing.'); }
  };
  function endShow() {
    if (!currentShow.current) return;
    currentShow.current.ended = Math.max(currentShow.current.ended, Date.now());
    persist(); currentShow.current = null; setRecording(false); setShows([...history.current]);
  }
  function stop() {
    version.current++; endShow();
    const active = input.current; input.current = null;
    if (pending.current) {
      clearTimeout(pending.current.timer);
      pending.current.reject(Error('Capture stopped.')); pending.current = null;
    }
    if (active) {
      active.node.port.onmessage = null;
      active.context.removeEventListener('statechange', active.onStateChange);
      active.stream.getTracks().forEach(t => { t.onended = null; t.stop(); });
      try { active.source.disconnect(); } catch { /* ignore */ }
      try { active.node.disconnect(); } catch { /* ignore */ }
      try { active.analyser.disconnect(); } catch { /* ignore */ }
      try { active.mute.disconnect(); } catch { /* ignore */ }
    }
    latest.current = null; setStatus('idle'); setRing(null);
  }
  useEffect(() => {
    const enumerate = () => navigator.mediaDevices?.enumerateDevices().then(list => setDevices(list.filter(d => d.kind === 'audioinput'))).catch(() => {});
    enumerate();
    navigator.mediaDevices?.addEventListener('devicechange', enumerate);
    const flush = () => { if (currentShow.current) persist(); };
    window.addEventListener('pagehide', flush);
    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', enumerate);
      window.removeEventListener('pagehide', flush); stop();
    };
    // The handlers read the current stream and show via refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!recording || !navigator.wakeLock) return;
    let done = false, lock: WakeLockSentinel | null = null;
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (done) await next.release(); else lock = next;
      } catch { /* Battery-saving modes can decline the request. */ }
    };
    void keepAwake(); document.addEventListener('visibilitychange', keepAwake);
    return () => { done = true; void lock?.release().catch(() => {}); document.removeEventListener('visibilitychange', keepAwake); };
  }, [recording]);

  async function start(device: string) {
    stop();
    const ticket = version.current;
    setWarning(''); setStatus('starting');
    let stream: MediaStream | undefined, context: AudioContext | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('Microphone capture needs HTTPS or localhost in a supported browser.');
      context = await soundDeskAudio.ensureWorkletModule('/measurement-processor.js');
      stream = await navigator.mediaDevices.getUserMedia({ audio: {
        deviceId: device ? { exact: device } : undefined, channelCount: { ideal: 2 },
        echoCancellation: false, noiseSuppression: false, autoGainControl: false
      } });
      if (version.current !== ticket) throw Error('Capture cancelled.');
      const node = new AudioWorkletNode(context, 'sounddesk-measurement', { channelInterpretation: 'discrete', outputChannelCount: [1] });
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser(), mute = context.createGain();
      analyser.fftSize = 8192; analyser.smoothingTimeConstant = 0.42;
      mute.gain.value = 0;
      source.connect(node).connect(analyser).connect(mute).connect(context.destination);
      const track = stream.getAudioTracks()[0], rate = context.sampleRate;
      const audioEpoch = Date.now() - context.currentTime * 1000;
      const settings = track.getSettings();
      const onStateChange = () => {
        if (context?.state === 'closed' && input.current) { stop(); setWarning('Audio capture was interrupted. The show log was saved.'); }
      };
      context.addEventListener('statechange', onStateChange);
      input.current = { context, stream, source, analyser, node, mute, onStateChange, name: track.label || 'Microphone' };
      setStatus('live'); setOffset(null); setMeter(null); total.current = emptyBlock();
      bins.current.fill(-Infinity);
      if (settings.autoGainControl || settings.echoCancellation || settings.noiseSuppression)
        setWarning('This input reports automatic processing. Use a raw interface input for calibration.');
      void navigator.mediaDevices.enumerateDevices().then(list => setDevices(list.filter(d => d.kind === 'audioinput'))).catch(() => {});
      track.onended = () => { stop(); setWarning('The audio input disconnected. The show log was saved.'); };
      track.onmute = () => { latest.current=null; setWarning('Input muted. Check the device and verify coverage in the show report.'); };
      let candidate = 0, held = 0, lastSaved = 0;
      node.port.onmessage = ({ data }) => {
        if (version.current !== ticket) return;
        if (data.type !== 'meter') {
          const request = pending.current;
          if (!request) return;
          clearTimeout(request.timer); pending.current = null;
          if (data.type === 'capture') request.resolve({ ref: data.ref, mic: data.mic, rate });
          else request.reject(Error('Use a stereo interface with reference on the left and measurement on the right.'));
          return;
        }
        const block: MeterBlock = data;
        if (track.muted) return;
        latest.current = block; accumulate(total.current, block);
        setMeter({ ...total.current, energy: [...total.current.energy], peaks: [...total.current.peaks] });
        analyser.getFloatFrequencyData(bins.current);
        const tone = ringingTone(bins.current, rate / analyser.fftSize);
        const f = tone?.hz || 0;
        held = f && Math.abs(f - candidate) < Math.max(rate / analyser.fftSize * 2, f * 0.015) ? held + 1 : 1;
        candidate = f; setRing(held >= 4 ? tone : null);
        const show = currentShow.current;
        const now = audioEpoch + data.endTime * 1000;
        if (show && now - block.samples / rate * 1000 >= show.started) {
          logBlock(show, block, now);
          if (now - lastSaved > 5000) { persist(); lastSaved = now; }
        }
      };
    } catch (e) {
      stream?.getTracks().forEach(t => t.stop());
      if (version.current === ticket) { setStatus('idle'); setWarning(e instanceof Error ? e.message : 'Could not open input.'); }
    }
  }
  function calibrate(reference: number) {
    const block = latest.current;
    if (recording || !block || !Number.isFinite(reference) || reference < 40 || reference > 140) throw Error('Enter a reference level from 40 to 140 dB and connect a live input.');
    const z = energyDb(block.energy[2], block.samples);
    if (!Number.isFinite(z) || z < -90 || block.clipped) throw Error('A steady, unclipped calibration signal is required.');
    setOffset(reference - z); total.current = emptyBlock(); setMeter(null);
  }
  function beginShow(title: string, microphonePosition: string) {
    if (!input.current || currentShow.current) return;
    const now = Date.now();
    const show: Show = { ...emptyBlock(), title: title.trim() || 'Untitled show', started: now, ended: now, source: input.current.name, offset, rate: input.current.context.sampleRate, minutes: [], microphonePosition: microphonePosition.trim() };
    history.current = [show, ...history.current]; currentShow.current = show;
    setShows([...history.current]); setRecording(true);
  }
  function capture(): Promise<Pair> {
    const active = input.current;
    if (!active || pending.current) return Promise.reject(Error('Connect a stereo input and wait for the current capture.'));
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => { pending.current = null; reject(Error('Input timed out. Check your stereo interface.')); }, 5000);
      pending.current = { resolve, reject, timer }; active.node.port.postMessage('capture');
    });
  }
  return { status, start, stop, warning, devices, input: input.current, bins, offset, meter, inputPeak: latest.current?.peaks[2], ring, calibrate, capture, beginShow, endShow, shows, recording };
}
export type Measurement = ReturnType<typeof useMeasurement>;


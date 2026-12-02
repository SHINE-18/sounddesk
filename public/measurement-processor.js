// First-order bilinear sections. Normalize each section at 1 kHz to keep
// both complete weighting networks at unity at the calibration frequency.
class Section {
  constructor(hz, highpass) {
    const k = Math.PI * hz / sampleRate;
    this.pole = (1 - k) / (1 + k);
    this.sign = highpass ? -1 : 1;
    const angle = 2 * Math.PI * 1000 / sampleRate;
    this.gain = Math.sqrt((1 + this.pole ** 2 - 2 * this.pole * Math.cos(angle)) /
      (2 + 2 * this.sign * Math.cos(angle)));
    this.last = 0;
    this.out = 0;
  }
  tick(x) {
    this.out = this.gain * (x + this.sign * this.last) + this.pole * this.out;
    this.last = x;
    return this.out;
  }
}

class MeasurementProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.common = [new Section(20.6, true), new Section(20.6, true), new Section(12194, false), new Section(12194, false)];
    this.extra = [new Section(107.7, true), new Section(737.9, true)];
    this.reset();
    this.port.onmessage = ({ data }) => {
      if (data === 'capture') {
        this.reference = new Float32Array(sampleRate);
        this.measurement = new Float32Array(sampleRate);
        this.written = 0;
      }
    };
  }
  reset() {
    this.samples = 0;
    this.energy = [0, 0, 0];
    this.peaks = [0, 0, 0];
    this.clipped = false;
  }
  process(inputs, outputs) {
    const channels = inputs[0];
    if (!channels?.length) return true;
    const measurement = channels[1] || channels[0];
    // The analysis output feeds only an analyser and a muted gain.
    outputs[0][0].set(measurement);
    for (const z of measurement) {
      let c = z;
      for (const filter of this.common) c = filter.tick(c);
      const a = this.extra[1].tick(this.extra[0].tick(c));
      this.energy[0] += a*a; this.energy[1] += c*c; this.energy[2] += z*z;
      this.peaks[0] = Math.max(this.peaks[0], Math.abs(a));
      this.peaks[1] = Math.max(this.peaks[1], Math.abs(c));
      this.peaks[2] = Math.max(this.peaks[2], Math.abs(z));
      if (Math.abs(z) >= 0.999) this.clipped = true;
    }
    this.samples += measurement.length;
    if (this.samples >= sampleRate / 4) {
      this.port.postMessage({ type: 'meter', energy: this.energy, peaks: this.peaks, samples: this.samples, clipped: this.clipped,
        endTime: (currentFrame + measurement.length) / sampleRate });
      this.reset();
    }
    if (this.reference) {
      if (channels.length < 2) {
        this.port.postMessage({ type: 'mono' });
        this.reference = this.measurement = null;
      } else {
        const count = Math.min(measurement.length, this.reference.length - this.written);
        this.reference.set(channels[0].subarray(0, count), this.written);
        this.measurement.set(measurement.subarray(0, count), this.written);
        this.written += count;
        if (this.written === this.reference.length) {
          this.port.postMessage({ type: 'capture', ref: this.reference, mic: this.measurement }, [this.reference.buffer, this.measurement.buffer]);
          this.reference = this.measurement = null;
        }
      }
    }
    return true;
  }
}
registerProcessor('sounddesk-measurement', MeasurementProcessor);


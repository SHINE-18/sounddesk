/**
 * Downward noise gate AudioWorkletProcessor for SoundDesk Phase 2C.
 * Smooth envelope follower with threshold (dB), range (dB), attack (ms),
 * release (ms), and bypass control.
 */
class SoundDeskGateProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'thresholdDb', defaultValue: -36, minValue: -60, maxValue: 0, automationRate: 'k-rate' },
      { name: 'rangeDb', defaultValue: -24, minValue: -60, maxValue: 0, automationRate: 'k-rate' },
      { name: 'attackMs', defaultValue: 3, minValue: 0.5, maxValue: 50, automationRate: 'k-rate' },
      { name: 'releaseMs', defaultValue: 140, minValue: 20, maxValue: 500, automationRate: 'k-rate' },
      { name: 'bypass', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.env = 0;
    this.gain = 1;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !output || input.length === 0) return true;

    const bypass = parameters.bypass[0] >= 0.5;
    if (bypass) {
      for (let ch = 0; ch < output.length; ch++) {
        const inCh = input[ch] || input[0];
        if (inCh) output[ch].set(inCh);
      }
      this.gain = 1;
      return true;
    }

    const threshLin = Math.pow(10, parameters.thresholdDb[0] / 20);
    const floorGain = Math.pow(10, parameters.rangeDb[0] / 20);
    const attCoeff = Math.exp(-1 / Math.max(1, (parameters.attackMs[0] / 1000) * sampleRate));
    const relCoeff = Math.exp(-1 / Math.max(1, (parameters.releaseMs[0] / 1000) * sampleRate));

    const frames = output[0].length;
    const chCount = input.length;

    for (let i = 0; i < frames; i++) {
      let peak = 0;
      for (let ch = 0; ch < chCount; ch++) {
        const s = Math.abs(input[ch][i]);
        if (s > peak) peak = s;
      }

      if (peak > this.env) {
        this.env = attCoeff * this.env + (1 - attCoeff) * peak;
      } else {
        this.env = relCoeff * this.env + (1 - relCoeff) * peak;
      }

      const targetGain = this.env >= threshLin ? 1 : floorGain;
      const coeff = targetGain > this.gain ? attCoeff : relCoeff;
      this.gain = coeff * this.gain + (1 - coeff) * targetGain;

      for (let ch = 0; ch < output.length; ch++) {
        const inCh = input[ch] || input[0];
        output[ch][i] = inCh ? inCh[i] * this.gain : 0;
      }
    }

    return true;
  }
}

registerProcessor('sounddesk-gate', SoundDeskGateProcessor);


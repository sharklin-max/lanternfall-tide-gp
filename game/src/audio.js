// Lanternfall Tide GP — synthesised sound. No audio files, no network:
// engine hum, countdown beeps, drift hiss, pickup chimes and the fog bell
// are all WebAudio oscillators and filtered noise, started on first input.

class HarbourAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.noiseGain = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a low-pass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 28;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    sub.start();
    this.engineSub = sub;
    // Drift / rain noise bed.
    const len = this.ctx.sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1400;
    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0;
    noise.connect(band);
    band.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    noise.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  engine(speedRatio, throttle, drifting, raining) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 52 + speedRatio * 190 + (throttle ? 14 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.06);
    this.engineGain.gain.setTargetAtTime(0.035 + speedRatio * 0.05, t, 0.09);
    const noiseLevel = (drifting ? 0.05 : 0) + (raining ? 0.018 : 0);
    this.noiseGain.gain.setTargetAtTime(noiseLevel, t, 0.12);
  }

  engineOff() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, t, 0.15);
    this.noiseGain.gain.setTargetAtTime(0, t, 0.15);
  }

  tone(freq, seconds, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.09); }
  pickup() { this.tone(720, 0.14, 'sine', 0.12, 1180); }
  coin() { this.tone(1320, 0.1, 'triangle', 0.1, 1760); }
  thud() { this.tone(90, 0.18, 'sine', 0.2, 48); }
  surge() { this.tone(320, 0.7, 'sawtooth', 0.07, 980); }
  bell() { this.tone(196, 1.4, 'sine', 0.14); this.tone(294, 1.1, 'sine', 0.06); }
  fanfare() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.42, 'triangle', 0.13), i * 150);
    });
  }
}

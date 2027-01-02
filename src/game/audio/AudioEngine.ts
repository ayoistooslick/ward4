/**
 * Original synthesised audio (Web Audio API). No third-party sounds or licences.
 * Audio never carries essential information by itself; every cue has a visual
 * and text equivalent.
 */

import type { AudioSettings } from '../settings.ts';

export type SfxName =
  | 'ui'
  | 'select'
  | 'walk'
  | 'treatStart'
  | 'treatDone'
  | 'death'
  | 'shiftClear'
  | 'shiftLoss'
  | 'pause'
  | 'resume';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientStarted = false;
  private settings: AudioSettings;

  constructor(settings: AudioSettings) {
    this.settings = { ...settings };
  }

  get supported(): boolean {
    return typeof window !== 'undefined' && ('AudioContext' in window || 'webkitAudioContext' in window);
  }

  updateSettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    this.applyGains();
  }

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock(): void {
    if (!this.supported) return;
    try {
      if (!this.ctx) {
        const Ctor = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)!;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.connect(this.master);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.connect(this.master);
        this.applyGains();
        this.startAmbient();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  suspendContext(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resumeContext(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private applyGains(): void {
    if (!this.ctx || !this.master || !this.musicGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const mute = this.settings.muted ? 0 : 1;
    this.master.gain.setTargetAtTime(mute, t, 0.03);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.5, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.8, t, 0.02);
  }

  /** Soft ward ambience: low hum + filtered air noise + quiet monitor beeps. */
  private startAmbient(): void {
    if (!this.ctx || this.ambientStarted || !this.musicGain) return;
    this.ambientStarted = true;
    const ctx = this.ctx;

    // Airy room noise.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.97 + white * 0.03;
      data[i] = last * 3.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 420;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.12;
    noise.connect(noiseFilter).connect(noiseGain).connect(this.musicGain);
    noise.start();
    this.ambientNodes.push(noise);

    // Warm electrical hum with a slow swell.
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 58;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain).connect(humGain.gain);
    hum.connect(humGain).connect(this.musicGain);
    hum.start();
    lfo.start();
    this.ambientNodes.push(hum, lfo);

    // Distant monitor beep, gentle and sparse.
    const scheduleBeep = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      this.tone(880, 0.05, 0.04, 'sine', this.musicGain!, 0.01);
      window.setTimeout(scheduleBeep, 2600 + Math.random() * 1400);
    };
    window.setTimeout(scheduleBeep, 1800);
  }

  private tone(
    freq: number,
    duration: number,
    peak: number,
    type: OscillatorType = 'sine',
    dest?: AudioNode | null,
    attack = 0.008,
    slideTo?: number,
    delay = 0,
  ): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const out = dest ?? this.sfxGain;
    if (!out) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g).connect(out);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  private noiseBurst(duration: number, peak: number, freq: number, delay = 0, dest?: AudioNode | null): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const out = dest ?? this.sfxGain;
    if (!out) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = peak;
    src.connect(filter).connect(g).connect(out);
    src.start(t0);
  }

  play(name: SfxName): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    switch (name) {
      case 'ui':
        this.tone(620, 0.07, 0.12, 'sine', null, 0.006, 760);
        break;
      case 'select':
        this.tone(520, 0.09, 0.16, 'triangle', null, 0.006);
        this.tone(780, 0.12, 0.14, 'triangle', null, 0.006, undefined, 0.08);
        break;
      case 'walk':
        // Soft shoe tap, kept quiet to avoid repetition.
        this.noiseBurst(0.05, 0.05, 900);
        break;
      case 'treatStart':
        this.tone(392, 0.16, 0.13, 'sine', null, 0.02);
        this.noiseBurst(0.25, 0.05, 2400);
        break;
      case 'treatDone':
        this.tone(660, 0.14, 0.2, 'triangle', null, 0.008);
        this.tone(880, 0.2, 0.18, 'triangle', null, 0.008, undefined, 0.1);
        break;
      case 'death':
        this.tone(330, 0.42, 0.3, 'sawtooth', null, 0.01, 196);
        this.tone(196, 0.7, 0.24, 'triangle', null, 0.02, 130, 0.28);
        break;
      case 'shiftClear':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.26, 0.2, 'triangle', null, 0.01, undefined, i * 0.11));
        break;
      case 'shiftLoss':
        [440, 392, 311.13, 261.63].forEach((f, i) => this.tone(f, 0.34, 0.2, 'sine', null, 0.015, undefined, i * 0.14));
        break;
      case 'pause':
        this.tone(440, 0.12, 0.14, 'sine', null, 0.01, 330);
        break;
      case 'resume':
        this.tone(392, 0.12, 0.14, 'sine', null, 0.01, 520);
        break;
    }
  }
}

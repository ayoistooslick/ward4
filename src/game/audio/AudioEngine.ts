/**
 * Ward 4 audio engine.
 *
 * Plays the original audio set in /audio: a gentle guitar/piano/marimba loop,
 * a separate soft ward ambience loop, and understated interaction sounds.
 * All files are rendered from scratch by tools/gen/make_audio.mjs.
 *
 * The music and ambience are decoded once and looped with the Web Audio API,
 * so the soundtrack never restarts when the screen, shift or round changes.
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

const SFX_NAMES: SfxName[] = [
  'ui',
  'select',
  'walk',
  'treatStart',
  'treatDone',
  'death',
  'shiftClear',
  'shiftLoss',
  'pause',
  'resume',
];

/** Exact loop lengths in seconds (the MP3 encoder padding is trimmed by loopEnd). */
const LOOP_SECONDS = { music: 72, ambient: 16 } as const;

export type AudioDebug = {
  unlocked: boolean;
  loaded: boolean;
  musicPlaying: boolean;
  ambientPlaying: boolean;
  loadedFiles: string[];
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loadStarted = false;
  private loaded = false;
  private musicSource: AudioBufferSourceNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private settings: AudioSettings;
  private readonly base: string;
  private walkSource: AudioBufferSourceNode | null = null;

  constructor(settings: AudioSettings) {
    this.settings = { ...settings };
    const base = import.meta.env.BASE_URL || './';
    this.base = base.endsWith('/') ? base : `${base}/`;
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
        this.ambientGain = this.ctx.createGain();
        this.ambientGain.connect(this.master);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.connect(this.master);
        this.applyGains();
        void this.loadAll();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  /** Pause the whole audio context (used when the page is hidden). */
  suspendContext(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resumeContext(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private applyGains(): void {
    if (!this.ctx || !this.master || !this.musicGain || !this.ambientGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const mute = this.settings.muted ? 0 : 1;
    this.master.gain.setTargetAtTime(mute, t, 0.03);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.62, t, 0.05);
    this.ambientGain.gain.setTargetAtTime(this.settings.musicVolume * 0.36, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.85, t, 0.02);
  }

  private async loadAll(): Promise<void> {
    if (this.loadStarted) return;
    this.loadStarted = true;
    const names = ['music', 'ambient', ...SFX_NAMES];
    const ctx = this.ctx;
    if (!ctx) return;
    await Promise.all(
      names.map(async (name) => {
        try {
          const res = await fetch(`${this.base}audio/${name}.mp3`);
          if (!res.ok) return;
          const data = await res.arrayBuffer();
          const buffer = await ctx.decodeAudioData(data);
          this.buffers.set(name, buffer);
        } catch {
          /* A missing file only silences that cue. Every cue has a visual equivalent. */
        }
      }),
    );
    this.loaded = true;
    if (this.ctx === ctx) this.startLoops();
  }

  /** Start the music and ambience loops once. They keep playing across screens and pauses. */
  private startLoops(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || !this.ambientGain) return;
    const music = this.buffers.get('music');
    if (music && !this.musicSource) {
      const src = ctx.createBufferSource();
      src.buffer = music;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = Math.min(LOOP_SECONDS.music, music.duration);
      src.connect(this.musicGain);
      src.start(0);
      this.musicSource = src;
    }
    const ambient = this.buffers.get('ambient');
    if (ambient && !this.ambientSource) {
      const src = ctx.createBufferSource();
      src.buffer = ambient;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = Math.min(LOOP_SECONDS.ambient, ambient.duration);
      src.connect(this.ambientGain);
      const offset = 0.6;
      src.start(0, offset);
      this.ambientSource = src;
    }
  }

  play(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.sfxGain) return;
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    // Footsteps are frequent: use one voice so rapid steps do not stack loudly.
    if (name === 'walk') {
      if (this.walkSource) {
        try {
          this.walkSource.stop();
        } catch {
          /* already stopped */
        }
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.sfxGain);
    if (name === 'walk') this.walkSource = src;
    src.start(0);
  }

  getDebug(): AudioDebug {
    return {
      unlocked: Boolean(this.ctx),
      loaded: this.loaded,
      musicPlaying: Boolean(this.musicSource && this.musicSource.buffer && this.ctx?.state === 'running'),
      ambientPlaying: Boolean(this.ambientSource && this.ambientSource.buffer && this.ctx?.state === 'running'),
      loadedFiles: [...this.buffers.keys()],
      musicVolume: this.settings.musicVolume,
      sfxVolume: this.settings.sfxVolume,
      muted: this.settings.muted,
    };
  }
}

/**
 * Original audio generator for Ward 4.
 *
 * Renders a calm garden-style soundtrack (fingerpicked acoustic guitar, soft
 * piano, light marimba, warm pad, distant birds) and gentle interaction
 * sounds entirely from scratch with simple physical/additive synthesis.
 * No third-party samples or licences are involved.
 *
 * Usage: node tools/gen/make_audio.mjs
 * Output: public/audio/*.mp3 (encoded with ffmpeg), plus build/audio/*.wav.
 */
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, 'public', 'audio');
const TMP = join(ROOT, 'build', 'audio');
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });

// Deterministic noise so the audio is reproducible.
let seed = 0x5eed1234;
function rnd() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x100000000;
}

function wavBuffer(channels, stereo) {
  const n = channels[0].length;
  const buf = Buffer.alloc(44 + n * (stereo ? 4 : 2));
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * (stereo ? 4 : 2), 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(stereo ? 2 : 1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * (stereo ? 4 : 2), 28);
  buf.writeUInt16LE(stereo ? 4 : 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * (stereo ? 4 : 2), 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < (stereo ? 2 : 1); c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      buf.writeInt16LE(Math.round(s * 32767), o);
      o += 2;
    }
  }
  return buf;
}

/** A simple canvas that can either wrap (seamless loop) or clip. */
class Canvas {
  constructor(seconds, wrap) {
    this.len = Math.round(seconds * SR);
    this.wrap = wrap;
    this.L = new Float32Array(this.len);
    this.R = new Float32Array(this.len);
  }
  add(i, v, pan = 0) {
    if (this.wrap) i = ((i % this.len) + this.len) % this.len;
    else if (i < 0 || i >= this.len) return;
    const gl = Math.cos((pan + 1) * Math.PI * 0.25);
    const gr = Math.sin((pan + 1) * Math.PI * 0.25);
    this.L[i] += v * gl;
    this.R[i] += v * gr;
  }
}

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Karplus-Strong plucked string: warm fingerpicked acoustic guitar. */
function pluck(cv, t0, freq, dur, gain, pan, bright = 0.5, decay = 0.9965) {
  const n = Math.round(dur * SR);
  const N = Math.max(2, Math.round(SR / freq));
  const line = new Float32Array(N);
  let lp = 0;
  for (let i = 0; i < N; i++) {
    const w = rnd() * 2 - 1;
    lp = lp * (0.55 - bright * 0.35) + w * (1 - (0.55 - bright * 0.35));
    line[i] = lp;
  }
  // Remove DC and scale.
  let mean = 0;
  for (let i = 0; i < N; i++) mean += line[i];
  mean /= N;
  for (let i = 0; i < N; i++) line[i] -= mean;
  const start = Math.round(t0 * SR);
  let p = 0;
  let prev = 0;
  // Body resonance warmth: gentle one-pole lowpass over the whole output.
  for (let i = 0; i < n; i++) {
    const cur = line[p];
    const nxt = line[(p + 1) % N];
    const out = cur;
    const damp = (cur + nxt) * 0.5 * decay;
    line[p] = damp;
    p = (p + 1) % N;
    const env = Math.min(1, i / (0.004 * SR)) * Math.min(1, (n - i) / (0.08 * SR));
    const body = prev = prev * 0.25 + out * 0.75;
    cv.add(start + i, body * gain * env, pan);
  }
}

/** Soft piano: additive partials with quick attack and warm exponential decay. */
function piano(cv, t0, freq, dur, gain, pan) {
  const start = Math.round(t0 * SR);
  const n = Math.round(dur * SR);
  const parts = [1, 2, 3, 4, 5, 6];
  const amps = [1, 0.42, 0.22, 0.12, 0.07, 0.04];
  const taus = [1.2, 0.85, 0.55, 0.4, 0.3, 0.22];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = 0;
    for (let k = 0; k < parts.length; k++) {
      const f = freq * parts[k] * (1 + 0.0007 * (k + 1)); // slight inharmonicity
      if (f > SR / 2.2) continue;
      v += amps[k] * Math.exp(-t / (taus[k] * (dur / 2.2))) * Math.sin(2 * Math.PI * f * t);
    }
    const attack = Math.min(1, i / (0.012 * SR));
    const release = Math.min(1, (n - i) / (0.15 * SR));
    // Soft felt hammer thump.
    const thump = i < 0.01 * SR ? (rnd() * 2 - 1) * 0.05 * (1 - i / (0.01 * SR)) : 0;
    cv.add(start + i, (v * 0.42 + thump) * gain * attack * release, pan);
  }
}

/** Light marimba: sine fundamental + soft 4th partial, quick mallet decay. */
function marimba(cv, t0, freq, dur, gain, pan) {
  const start = Math.round(t0 * SR);
  const n = Math.round(dur * SR);
  const tau = Math.max(0.18, Math.min(0.55, 2.2 / Math.sqrt(freq) * 0.5));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.exp(-t / tau) * Math.min(1, i / (0.004 * SR)) * Math.min(1, (n - i) / (0.04 * SR));
    let v = Math.sin(2 * Math.PI * freq * t);
    if (freq * 4 < SR / 2.2) v += 0.28 * Math.exp(-t / (tau * 0.35)) * Math.sin(2 * Math.PI * freq * 4 * t);
    if (freq * 9.2 < SR / 2.2) v += 0.07 * Math.exp(-t / (tau * 0.14)) * Math.sin(2 * Math.PI * freq * 9.2 * t);
    const click = i < 0.006 * SR ? (rnd() * 2 - 1) * 0.12 * (1 - i / (0.006 * SR)) : 0;
    cv.add(start + i, (v * 0.6 + click) * gain * env, pan);
  }
}

/** Warm pad tone: slow swelling sine with a touch of detune and vibrato. */
function pad(cv, t0, freq, dur, gain, pan) {
  const start = Math.round(t0 * SR);
  const n = Math.round(dur * SR);
  const attack = 1.1 * SR;
  const release = 1.4 * SR;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, i / attack) * Math.min(1, (n - i) / release);
    const vib = 1 + 0.0022 * Math.sin(2 * Math.PI * 0.17 * t + freq);
    const a = Math.sin(2 * Math.PI * freq * vib * t);
    const b = Math.sin(2 * Math.PI * freq * 1.004 * t + 1.3);
    cv.add(start + i, (a + b) * 0.5 * gain * env, pan);
  }
}

/** Soft distant bird chirp (a couple of short FM sweeps). */
function bird(cv, t0, gain, pan, base = 2700) {
  const chirps = 2 + Math.floor(rnd() * 2);
  for (let c = 0; c < chirps; c++) {
    const start = Math.round((t0 + c * 0.11) * SR);
    const len = Math.round((0.055 + rnd() * 0.03) * SR);
    const f0 = base * (0.92 + rnd() * 0.25);
    const f1 = f0 * (1.15 + rnd() * 0.2);
    for (let i = 0; i < len; i++) {
      const k = i / len;
      const f = f0 + (f1 - f0) * Math.sin(k * Math.PI);
      const env = Math.sin(k * Math.PI) ** 1.5;
      cv.add(start + i, Math.sin(2 * Math.PI * f * (i / SR)) * env * gain, pan);
    }
  }
}

/** Soft breath of air (lowpassed noise) with slow swell. */
function air(cv, t0, dur, gain, lowpass = 0.02) {
  const start = Math.round(t0 * SR);
  const n = Math.round(dur * SR);
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < n; i++) {
    const env = Math.min(1, i / (0.6 * SR)) * Math.min(1, (n - i) / (0.8 * SR));
    const w = rnd() * 2 - 1;
    lp += (w - lp) * lowpass;
    lp2 += (lp - lp2) * 0.05;
    cv.add(start + i, lp2 * gain * env * 8, 0);
  }
}

/** Gentle room/space: a few quiet wrapped echoes. */
function room(canvas, taps = [0.031, 0.067, 0.109, 0.163], gains = [0.16, 0.1, 0.06, 0.035]) {
  const { L, R } = canvas;
  const outL = Float32Array.from(L);
  const outR = Float32Array.from(R);
  for (let i = 0; i < canvas.len; i++) {
    let l = L[i];
    let r = R[i];
    for (let t = 0; t < taps.length; t++) {
      const d = Math.round(taps[t] * SR) * (t % 2 === 0 ? 1 : -1);
      let j = i - d;
      if (canvas.wrap) j = ((j % canvas.len) + canvas.len) % canvas.len;
      else if (j < 0 || j >= canvas.len) continue;
      l += R[j] * gains[t];
      r += L[j] * gains[t];
    }
    outL[i] = l;
    outR[i] = r;
  }
  canvas.L = outL;
  canvas.R = outR;
}

function normalize(cv, peak = 0.86) {
  let max = 0;
  for (let i = 0; i < cv.len; i++) max = Math.max(max, Math.abs(cv.L[i]), Math.abs(cv.R[i]));
  if (max < 1e-6) return;
  const g = peak / max;
  for (let i = 0; i < cv.len; i++) {
    cv.L[i] *= g;
    cv.R[i] *= g;
  }
}

function encode(name, cv, stereo, bitrate) {
  const wav = join(TMP, `${name}.wav`);
  writeFileSync(wav, wavBuffer(stereo ? [cv.L, cv.R] : [cv.L], stereo));
  const mp3 = join(OUT, `${name}.mp3`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', bitrate, mp3]);
  console.log('wrote', mp3);
}

// ── 1. Background music: 24 bars at 80 BPM (bar = 3 s) = 72 s seamless loop ─
{
  const BPM = 80;
  const BEAT = 60 / BPM; // 0.75 s
  const BAR = BEAT * 4; // 3 s
  const BARS = 24;
  const cv = new Canvas(BARS * BAR, true);

  // Chords per bar: root + voicing (MIDI notes). Warm, mostly major, calm.
  const CHORDS = [
    { root: 36, gtr: [48, 55, 60, 64, 67, 64, 60, 55], pad: [60, 64, 67, 71] }, // Cmaj7
    { root: 33, gtr: [45, 52, 57, 60, 64, 60, 57, 52], pad: [57, 60, 64, 67] }, // Am7
    { root: 29, gtr: [41, 48, 53, 57, 60, 57, 53, 48], pad: [53, 57, 60, 64] }, // Fmaj7
    { root: 31, gtr: [43, 50, 55, 59, 62, 59, 55, 50], pad: [55, 59, 62, 64] }, // G6
    { root: 36, gtr: [48, 55, 60, 64, 67, 64, 60, 55], pad: [60, 64, 67, 71] }, // Cmaj7
    { root: 28, gtr: [40, 47, 52, 55, 59, 55, 52, 47], pad: [55, 59, 62, 64] }, // Em7
    { root: 29, gtr: [41, 48, 53, 57, 60, 57, 53, 48], pad: [53, 57, 60, 64] }, // Fmaj7
    { root: 31, gtr: [43, 50, 55, 59, 62, 59, 55, 50], pad: [55, 59, 62, 64] }, // G6
  ];

  // Pentatonic-ish melody cells (MIDI numbers, null = rest), two bars each.
  const MELODY = [
    [76, null, 74, 72, null, 67, 69, 72],
    [76, null, 79, 76, null, 72, 74, null],
    [72, null, 69, 67, null, 64, 67, 69],
    [74, null, 76, 79, null, 76, 74, null],
    [76, 79, 81, null, 79, 76, 74, null],
    [72, null, 76, 74, null, 72, 69, null],
    [69, null, 72, 76, null, 74, 72, null],
    [74, null, 72, 69, null, 72, null, null],
  ];

  for (let bar = 0; bar < BARS; bar++) {
    const t0 = bar * BAR;
    const ch = CHORDS[bar % 8];
    const phrase = Math.floor(bar / 8);

    // Fingerpicked guitar: eighth-note arpeggio, slightly humanised timing.
    for (let i = 0; i < 8; i++) {
      const t = t0 + i * (BEAT / 2) + (rnd() - 0.5) * 0.012;
      const note = ch.gtr[i];
      const accent = i === 0 ? 1.0 : i === 4 ? 0.82 : 0.62;
      pluck(cv, t, midi(note), 2.2, 0.3 * accent * (0.92 + rnd() * 0.16), -0.35 + (i / 8) * 0.7 - 0.35 + 0.15, 0.55, 0.9962 + rnd() * 0.0008);
    }
    // Warm bass note on beats 1 and 3 (soft, from the guitar).
    pluck(cv, t0, midi(ch.root + 12), 2.6, 0.26, 0, 0.25, 0.9975);
    pluck(cv, t0 + 2 * BEAT, midi(ch.root + 12), 2.0, 0.16, 0, 0.25, 0.997);

    // Soft piano chord in the middle of each bar (wash of warmth).
    if (bar % 2 === 0) {
      ch.pad.forEach((n, k) => piano(cv, t0 + 0.02 + k * 0.018, midi(n), 3.2, 0.085, -0.2 + k * 0.13));
    } else {
      piano(cv, t0 + 2.6, midi(ch.pad[2]), 1.6, 0.07, 0.25);
      piano(cv, t0 + 2.64, midi(ch.pad[3]), 1.5, 0.06, 0.1);
    }

    // Slow pad across the bar and into the next one.
    if (bar % 4 === 0) {
      ch.pad.forEach((n, k) => pad(cv, t0, midi(n - 12), BAR * 4, 0.028, -0.5 + k * 0.33));
    }

    // Light marimba melody, softer every other phrase so it never nags.
    const mel = MELODY[bar % 8];
    const melGain = phrase === 1 ? 0.16 : 0.13;
    for (let i = 0; i < 8; i++) {
      const n = mel[i];
      if (n == null) continue;
      // Vary the melody a little in the last phrase.
      let note = n;
      if (phrase === 2 && (bar % 8 === 5 || bar % 8 === 6)) note = n + (i % 3 === 0 ? 2 : 0);
      const t = t0 + i * (BEAT / 2) + (i % 2 === 1 ? (BEAT / 2) * 0.5 : 0) + (rnd() - 0.5) * 0.01;
      marimba(cv, t, midi(note), 0.9, melGain * (0.9 + rnd() * 0.2), 0.32 + (rnd() - 0.5) * 0.2);
    }

    // Faint air and occasional faraway bird.
    if (bar % 8 === 2 || bar % 8 === 6) bird(cv, t0 + 1.4 + rnd() * 0.8, 0.035, -0.55, 2500 + rnd() * 500);
    if (bar % 8 === 4) bird(cv, t0 + 0.6 + rnd() * 0.5, 0.028, 0.6, 3000 + rnd() * 400);
    if (bar % 4 === 0) air(cv, t0, BAR * 4, 0.028, 0.015);
  }

  room(cv);
  normalize(cv, 0.82);
  encode('music', cv, true, '128k');
}

// ── 2. Ambience: 16 s seamless loop of soft ward air and distant birds ─────
{
  const cv = new Canvas(16, true);
  air(cv, 0, 16, 0.05, 0.012);
  // Gentle low warm hum.
  for (let i = 0; i < cv.len; i++) {
    const t = i / SR;
    const swell = 0.6 + 0.4 * Math.sin(2 * Math.PI * t / 8);
    const hum = (Math.sin(2 * Math.PI * 55 * t) * 0.6 + Math.sin(2 * Math.PI * 110 * t) * 0.2) * 0.018 * swell;
    cv.L[i] += hum;
    cv.R[i] += hum;
  }
  // Sparse birds and a soft leaf rustle outside the window.
  bird(cv, 1.8, 0.03, -0.6, 2600);
  bird(cv, 6.4, 0.022, 0.55, 3100);
  bird(cv, 11.2, 0.026, -0.3, 2800);
  room(cv, [0.041, 0.083, 0.127], [0.12, 0.07, 0.04]);
  normalize(cv, 0.55);
  encode('ambient', cv, true, '96k');
}

// ── 3. Interaction sounds (short, soft, pleasant) ─────────────────────────
function sfx(name, seconds, build, bitrate = '128k') {
  const cv = new Canvas(seconds, false);
  build(cv);
  // Fade out the very end to avoid clicks.
  const fade = Math.min(cv.len, Math.round(0.02 * SR));
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    cv.L[cv.len - 1 - i] *= g;
    cv.R[cv.len - 1 - i] *= g;
  }
  normalize(cv, 0.8);
  encode(name, cv, false, bitrate);
}

sfx('ui', 0.18, (cv) => {
  marimba(cv, 0, midi(79), 0.16, 0.55, 0);
});

sfx('select', 0.55, (cv) => {
  marimba(cv, 0.0, midi(76), 0.5, 0.7, 0);
  marimba(cv, 0.09, midi(79), 0.45, 0.55, 0);
  pluck(cv, 0.0, midi(60), 0.5, 0.3, 0, 0.4);
});

sfx('walk', 0.14, (cv) => {
  // Soft shoe tap on tile.
  const n = cv.len;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.exp(-t / 0.025) * Math.min(1, i / 40);
    lp += ((rnd() * 2 - 1) - lp) * 0.12;
    cv.add(i, lp * env * 0.9 + Math.sin(2 * Math.PI * 120 * t) * Math.exp(-t / 0.02) * 0.15, 0);
  }
});

sfx('treatStart', 1.1, (cv) => {
  // Airy soft whoosh plus a warm marimba chime.
  let lp = 0;
  const n = Math.round(0.7 * SR);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const env = Math.sin(k * Math.PI) ** 1.4;
    lp += ((rnd() * 2 - 1) - lp) * (0.03 + k * 0.06);
    cv.add(i, lp * env * 0.55, 0);
  }
  marimba(cv, 0.1, midi(72), 0.9, 0.45, 0);
  marimba(cv, 0.22, midi(79), 0.8, 0.35, 0);
  pad(cv, 0.0, midi(60), 0.9, 0.1, 0);
});

sfx('treatDone', 1.7, (cv) => {
  // Gentle rising marimba + piano major chord.
  marimba(cv, 0.0, midi(72), 1.2, 0.55, -0.2);
  marimba(cv, 0.11, midi(76), 1.2, 0.5, 0);
  marimba(cv, 0.22, midi(79), 1.4, 0.55, 0.2);
  piano(cv, 0.24, midi(60), 1.4, 0.16, 0);
  piano(cv, 0.27, midi(64), 1.4, 0.14, 0.2);
  piano(cv, 0.3, midi(67), 1.4, 0.14, -0.2);
});

sfx('shiftClear', 3.2, (cv) => {
  // Warm acoustic strum, marimba flourish, soft piano.
  [48, 55, 60, 64, 67, 72].forEach((n, i) => pluck(cv, i * 0.045, midi(n), 3.0, 0.34, -0.3 + i * 0.1, 0.6, 0.9972));
  [72, 76, 79, 84, 79, 76, 84].forEach((n, i) => marimba(cv, 0.25 + i * 0.16, midi(n), 1.4, 0.36 + (i === 6 ? 0.1 : 0), i % 2 ? 0.3 : -0.3));
  [60, 64, 67, 71].forEach((n, i) => piano(cv, 0.3 + i * 0.02, midi(n), 2.8, 0.1, -0.2 + i * 0.15));
  pluck(cv, 1.5, midi(48), 1.6, 0.22, 0, 0.5, 0.997);
  pluck(cv, 1.52, midi(60), 1.6, 0.18, 0.2, 0.5, 0.997);
  bird(cv, 1.9, 0.03, 0.5, 2900);
});

sfx('shiftLoss', 2.4, (cv) => {
  // Soft, mild piano descent; calm, never harsh.
  piano(cv, 0.0, midi(69), 2.2, 0.24, 0);
  piano(cv, 0.18, midi(76), 2.2, 0.16, 0.2);
  piano(cv, 0.62, midi(64), 1.8, 0.2, 0);
  piano(cv, 0.82, midi(60), 1.6, 0.18, -0.2);
  marimba(cv, 0.62, midi(64), 1.2, 0.22, 0);
  marimba(cv, 0.86, midi(60), 1.2, 0.2, 0);
  pad(cv, 0.0, midi(48), 2.4, 0.08, 0);
});

sfx('death', 2.2, (cv) => {
  // Soft low minor piano chord with a low marimba; sad but gentle.
  piano(cv, 0.0, midi(50), 2.0, 0.24, -0.1);
  piano(cv, 0.02, midi(53), 2.0, 0.18, 0.1);
  piano(cv, 0.05, midi(57), 2.0, 0.16, 0.2);
  piano(cv, 0.55, midi(45), 1.6, 0.2, 0);
  marimba(cv, 0.0, midi(62), 1.4, 0.3, 0);
  marimba(cv, 0.6, midi(57), 1.4, 0.26, 0);
  pad(cv, 0.0, midi(38), 2.2, 0.1, 0);
});

sfx('pause', 0.35, (cv) => {
  marimba(cv, 0.0, midi(72), 0.3, 0.45, 0);
  marimba(cv, 0.07, midi(67), 0.28, 0.4, 0);
});

sfx('resume', 0.4, (cv) => {
  marimba(cv, 0.0, midi(67), 0.3, 0.4, 0);
  marimba(cv, 0.07, midi(72), 0.3, 0.45, 0);
});

// Clean up intermediate WAVs.
rmSync(TMP, { recursive: true, force: true });
console.log('done');

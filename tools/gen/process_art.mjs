#!/usr/bin/env node
/**
 * Turns generated raw illustrations into production game sprites.
 *
 *   tools/gen/raw/{nurse,paul,ivan,...,ben,room}.{png,jpg,jpeg,webp}
 *        -> public/assets/art/{nurse,<patientId>,ward}.png
 *
 * - Decodes raw images with resvg (ffmpeg is used for webp first).
 * - Flood-fills the flat studio background from the border (green / magenta /
 *   neutral grey auto-detected) and trims to the content box.
 * - Resizes with high quality resampling to 2x game resolution.
 *
 * Usage: node tools/gen/process_art.mjs [names...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';
import { PNG } from 'pngjs';

const RAW = 'tools/gen/raw';
const OUT = 'public/assets/art';
const PATIENTS = ['paul', 'ivan', 'sophie', 'derek', 'ellen', 'noah', 'claire', 'marcus', 'grace', 'leo', 'amara', 'ben'];
const TARGETS = {
  nurse: { kind: 'height', value: 900 },
  ward: { kind: 'size', w: 1600, h: 900 },
  patient: { kind: 'width', value: 840 },
};

function findRaw(name) {
  for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
    const p = path.join(RAW, `${name}.${ext}`);
    if (fs.existsSync(p) && fs.statSync(p).size > 5000) return p;
  }
  return null;
}

function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.slice(1, 4).toString() === 'PNG') return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), mime: 'image/png' };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5), mime: 'image/jpeg' };
      }
      i += 2 + len;
    }
    throw new Error('JPEG size not found');
  }
  throw new Error('Unsupported raw format for ' + file);
}

function renderImageToPng(file, outW, outH) {
  const { w, h, mime } = imageSize(file);
  const b64 = fs.readFileSync(file).toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${w} ${h}"><image href="data:${mime};base64,${b64}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none"/></svg>`;
  const r = new Resvg(svg, { fitTo: { mode: 'original' } });
  return PNG.sync.read(Buffer.from(r.render().asPng()));
}

function ensurePng(name, rawFile) {
  if (rawFile.endsWith('.webp')) {
    const tmp = path.join('/tmp', `ward4-${name}.png`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', rawFile, tmp]);
    return tmp;
  }
  return rawFile;
}

function px(png, x, y) {
  const i = (y * png.width + x) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]];
}

function sampleBg(png) {
  const pts = [];
  const S = 10;
  const corners = [
    [4, 4], [png.width - 4 - S, 4], [4, png.height - 4 - S], [png.width - 4 - S, png.height - 4 - S],
    [Math.floor(png.width / 2), 3], [Math.floor(png.width / 2), png.height - 4],
  ];
  for (const [cx, cy] of corners) {
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
      const x = Math.max(0, Math.min(png.width - 1, cx + dx));
      const y = Math.max(0, Math.min(png.height - 1, cy + dy));
      pts.push(px(png, x, y));
    }
  }
  const avg = [0, 0, 0];
  for (const p of pts) { avg[0] += p[0]; avg[1] += p[1]; avg[2] += p[2]; }
  return avg.map((v) => v / pts.length);
}

function isBgCandidate(c, bg) {
  const [r, g, b] = c;
  // Chroma green
  if (g > 150 && g > r * 1.35 && g > b * 1.35) return true;
  // Chroma magenta
  if (r > 150 && b > 150 && g < r * 0.72 && g < b * 0.72) return true;
  // Near the sampled studio background
  const d = Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]);
  if (d < 34) return true;
  return false;
}

/** Flood fill background from all border pixels. */
const NO_NEUTRAL = new Set(['nurse']);

function keyBackground(png, name = '') {
  const bg = sampleBg(png);
  const w = png.width;
  const h = png.height;
  const visited = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const k = y * w + x;
    if (visited[k]) return;
    const c = px(png, x, y);
    if (c[3] === 0) { visited[k] = 1; stack.push(x, y); return; }
    const tol = 1.0;
    // Slightly wider tolerance for neutral studio backgrounds at the edge.
    if (!isBgCandidate(c, bg)) return;
    visited[k] = 1;
    stack.push(x, y);
    void tol;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    const i = (y * w + x) * 4;
    png.data[i + 3] = 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  // Remove strong chroma remnants anywhere (e.g. background showing through
  // the gaps of the bed frame or wheels).
  for (let i = 0; i < png.data.length; i += 4) {
    const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
    const green = g > 185 && r < 135 && b < 145 && g - Math.max(r, b) > 70;
    const magenta = r > 175 && b > 150 && g < 105 && Math.min(r, b) - g > 80;
    if (green || magenta) png.data[i + 3] = 0;
  }
  // Neutral soft-shadow pass: grow transparency from cleared pixels into light,
  // unsaturated grey (studio floor shadows, leftover soft halos). Dark ink
  // outlines stop the growth, so enclosed objects (pillows, coats) stay intact.
  // Disabled for characters whose white clothing touches the background without
  // an outline (the nurse illustration).
  if (!NO_NEUTRAL.has(name)) {
    const stack2 = [];
    const seen = new Uint8Array(w * h);
    const tryPush = (x, y, fromOpaque) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const k = y * w + x;
      if (seen[k]) return;
      const i = k * 4;
      if (png.data[i + 3] === 0) {
        if (!fromOpaque) { seen[k] = 1; stack2.push(x, y); }
        return;
      }
      const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (mx - mn < 30 && lum > 110) {
        seen[k] = 1;
        stack2.push(x, y);
      }
    };
    // Seed: all transparent pixels touching the border and the background flood.
    for (let x = 0; x < w; x++) { tryPush(x, 0, false); tryPush(x, h - 1, false); }
    for (let y = 0; y < h; y++) { tryPush(0, y, false); tryPush(w - 1, y, false); }
    // Also seed transparent pixels beside opaque ones anywhere (holes inside frames).
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const k = y * w + x;
        if (seen[k] || png.data[k * 4 + 3] !== 0) continue;
        const n = (x + 1) + y * w, s = (x - 1) + y * w, u = x + (y + 1) * w, d = x + (y - 1) * w;
        if (png.data[n * 4 + 3] || png.data[s * 4 + 3] || png.data[u * 4 + 3] || png.data[d * 4 + 3]) {
          seen[k] = 1; stack2.push(x, y);
        }
      }
    }
    while (stack2.length) {
      const y = stack2.pop();
      const x = stack2.pop();
      const i = (y * w + x) * 4;
      // Only erase pixels that are part of the neutral grey region.
      const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (png.data[i + 3] !== 0 && !(mx - mn < 30 && lum > 110)) continue;
      png.data[i + 3] = 0;
      tryPush(x + 1, y, true); tryPush(x - 1, y, true); tryPush(x, y + 1, true); tryPush(x, y - 1, true);
    }
  }
  // For the nurse illustration: remove the soft grey floor-shadow ellipse under
  // the shoes (bottom band, unsaturated grey only; the shoes are beige/brown).
  if (NO_NEUTRAL.has(name)) {
    const y0 = Math.floor(h * 0.88);
    for (let y = y0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (png.data[i + 3] === 0) continue;
        const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (mx - mn < 22 && lum > 120) png.data[i + 3] = 0;
      }
    }
  }
  // Magenta studio-shadow pass (patients): only pixels that sit BELOW the
  // character/bed silhouette in their column (the dropped magenta floor shadow)
  // are removed. Purple blankets inside the silhouette are never touched.
  if (!NO_NEUTRAL.has(name)) {
    const isPink = (r, g, b, strict) => {
      const diff = Math.abs(r - b);
      const mn = Math.min(r, b);
      if (strict) return diff < 44 && mn - g > 26 && (r + b) / 2 > 85;
      return diff < 48 && mn - g > 10 && (r + b) / 2 > 70;
    };
    const bottom = new Int32Array(w).fill(-1);
    for (let x = 0; x < w; x++) {
      for (let y = h - 1; y >= 0; y--) {
        const i = (y * w + x) * 4;
        if (png.data[i + 3] > 40 && !isPink(png.data[i], png.data[i + 1], png.data[i + 2], true)) { bottom[x] = y; break; }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (png.data[i + 3] === 0) continue;
        if (y > bottom[x] && isPink(png.data[i], png.data[i + 1], png.data[i + 2], true)) png.data[i + 3] = 0;
      }
    }
    for (let pass = 0; pass < 3; pass++) {
      const copyA = Buffer.from(png.data);
      const clear = (x, y) => x < 0 || y < 0 || x >= w || y >= h || copyA[(y * w + x) * 4 + 3] === 0;
      let changed = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (png.data[i + 3] === 0 || y <= bottom[x]) continue;
          if (!(clear(x - 1, y) || clear(x + 1, y) || clear(x, y - 1) || clear(x, y + 1))) continue;
          if (isPink(png.data[i], png.data[i + 1], png.data[i + 2], false)) { png.data[i + 3] = 0; changed++; }
        }
      }
      if (!changed) break;
    }
  }
  // Soften the remaining halo: pixels next to transparent that are close to bg
  // become partially transparent.
  const copy = Buffer.from(png.data);
  const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : copy[(y * w + x) * 4 + 3]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (png.data[i + 3] === 0) continue;
      const nearTransparent = A(x - 1, y) === 0 || A(x + 1, y) === 0 || A(x, y - 1) === 0 || A(x, y + 1) === 0;
      if (!nearTransparent) continue;
      const c = px(png, x, y);
      const d = Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]);
      const chroma = isBgCandidate(c, bg);
      if (chroma && d < 150) {
        const a = Math.max(0, Math.min(1, d / 150));
        png.data[i + 3] = Math.round(255 * a * 0.6);
      }
    }
  }
  return bg;
}

function trim(png, pad = 6) {
  let minX = png.width, minY = png.height, maxX = -1, maxY = -1;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      if (png.data[(y * png.width + x) * 4 + 3] > 24) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return png;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(png.width - 1, maxX + pad); maxY = Math.min(png.height - 1, maxY + pad);
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(png, out, minX, minY, w, h, 0, 0);
  return out;
}

function encodePng(png) {
  return PNG.sync.write(png, { colorType: 6 });
}

function resizePng(png, outW, outH) {
  const b64 = encodePng(png).toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${png.width} ${png.height}"><image href="data:image/png;base64,${b64}" x="0" y="0" width="${png.width}" height="${png.height}" preserveAspectRatio="none"/></svg>`;
  const r = new Resvg(svg, { fitTo: { mode: 'original' } });
  return Buffer.from(r.render().asPng());
}

function processCharacter(name, targetKind, targetValue) {
  const raw = findRaw(name);
  if (!raw) return false;
  const pngFile = ensurePng(name, raw);
  const { w, h } = imageSizeRestored(pngFile);
  const png = renderImageToPng(pngFile, w, h);
  const bg = keyBackground(png, name);
  const cut = trim(png);
  let outW, outH;
  if (targetKind === 'height') { outH = targetValue; outW = Math.round((cut.width / cut.height) * outH); }
  else { outW = targetValue; outH = Math.round((cut.height / cut.width) * outW); }
  const resized = resizePng(cut, outW, outH);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${name}.png`), resized);
  console.log(`OK ${name}: raw ${w}x${h} bg=rgb(${bg.map((v) => Math.round(v)).join(',')}) cut ${cut.width}x${cut.height} -> ${outW}x${outH}`);
  return true;
}

function imageSizeRestored(file) {
  // webp-temp files are PNG (ffmpeg output); png/jpg work directly.
  return imageSize(file);
}

function cropToAspect(png, aspect) {
  const cur = png.width / png.height;
  let cw = png.width;
  let ch = png.height;
  if (cur > aspect) cw = Math.round(png.height * aspect);
  else if (cur < aspect) ch = Math.round(png.width / aspect);
  const x0 = Math.floor((png.width - cw) / 2);
  const y0 = Math.floor((png.height - ch) / 2);
  const out = new PNG({ width: cw, height: ch });
  PNG.bitblt(png, out, x0, y0, cw, ch, 0, 0);
  return out;
}

function processWard() {
  const raw = findRaw('room');
  if (!raw) return false;
  const pngFile = ensurePng('room', raw);
  const { w, h } = imageSizeRestored(pngFile);
  const png = renderImageToPng(pngFile, w, h);
  const targetW = 1600;
  const targetH = 900;
  const cropped = cropToAspect(png, targetW / targetH);
  const resized = resizePng(cropped, targetW, targetH);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'ward.png'), resized);
  console.log(`OK ward: raw ${w}x${h} crop ${cropped.width}x${cropped.height} -> ${targetW}x${targetH}`);
  return true;
}

const only = process.argv.slice(2);
const names = only.length ? only : ['nurse', ...PATIENTS, 'room'];
let done = 0;
let missing = [];
for (const name of names) {
  if (name === 'room' || name === 'ward') {
    if (processWard()) done++; else missing.push(name);
  } else if (name === 'nurse') {
    if (processCharacter('nurse', 'height', 900)) done++; else missing.push(name);
  } else {
    if (processCharacter(name, 'width', 840)) done++; else missing.push(name);
  }
}
console.log(`Processed ${done} image(s). Missing raw: ${missing.join(', ') || 'none'}`);

/**
 * Ward 4 — interface art: treated thumbs-up badge, resting/dead badge and a
 * small hand-drawn icon set. All original vector artwork.
 */
import { PAL, attrs, lin, svgDoc } from './lib.mjs';

const INK = '#3a2c3c';
const S = 2.4;
const rr = (x, y, w, h, r, fill, stroke = INK, sw = S, extra = {}) =>
  `<rect ${attrs({ x, y, width: w, height: h, rx: r, fill, stroke, 'stroke-width': sw, ...extra })}/>`;
const el = (cx, cy, rx, ry, fill, stroke = INK, sw = S, extra = {}) =>
  `<ellipse ${attrs({ cx, cy, rx, ry, fill, stroke, 'stroke-width': sw, ...extra })}/>`;
const pth = (d, fill, stroke = INK, sw = S, extra = {}) =>
  `<path ${attrs({ d, fill, stroke, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra })}/>`;
const circ = (cx, cy, r, fill, stroke = INK, sw = S, extra = {}) =>
  `<circle ${attrs({ cx, cy, r, fill, stroke, 'stroke-width': sw, ...extra })}/>`;

function thumbsBadge() {
  let s = '';
  const defs = [
    lin('tbRing', 0, 6, 0, 90, [[0, '#7cc48f'], [1, '#4f9c6a']]),
    lin('tbSkin', 0, 30, 0, 76, [[0, '#ffd9b8'], [1, '#f2b088']]),
  ];
  s += circ(48, 48, 42, '#fffaf0', INK, 3.4);
  s += circ(48, 48, 36, 'url(#tbRing)', INK, 2.4);
  // sparkle rays
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    s += `<line x1="${48 + Math.cos(a) * 37}" y1="${48 + Math.sin(a) * 37}" x2="${48 + Math.cos(a) * 42}" y2="${48 + Math.sin(a) * 42}" stroke="#fffaf0" stroke-width="3" stroke-linecap="round"/>`;
  }
  // thumbs-up hand
  s += pth('M 26 52 C 26 48 30 46 34 46 L 40 46 L 40 72 L 34 72 C 28 72 26 68 26 64 Z', '#f2b088', INK, 2.6);
  s += pth('M 40 46 L 40 72 C 46 72 54 70 62 66 C 68 62 70 56 66 52 C 64 48 58 46 52 46 Z', 'url(#tbSkin)', INK, 2.6);
  s += pth('M 46 46 L 46 36 C 46 28 50 24 55 24 C 60 24 62 30 60 36 L 58 46', 'url(#tbSkin)', INK, 2.6);
  s += pth('M 45 54 H 62 M 45 60 H 61 M 46 66 H 57', 'none', '#d18a63', 2);
  s += pth('M 30 52 V 66', 'none', '#d18a63', 2);
  return svgDoc(96, 96, s, defs.join(''));
}

function restBadge() {
  let s = '';
  const defs = [lin('rbBg', 0, 8, 0, 84, [[0, '#b9c4d6'], [1, '#8b9ab3']])];
  s += circ(48, 48, 42, '#f4f1ec', INK, 3.4);
  s += circ(48, 48, 36, 'url(#rbBg)', INK, 2.4);
  // soft crescent moon + star: quiet, non-graphic
  s += pth('M 56 26 C 42 28 32 40 34 54 C 36 66 48 72 60 68 C 48 66 40 56 42 44 C 43 36 48 30 56 26 Z', '#fff6dc', INK, 2.4);
  s += pth('M 60 36 l 2.4 5 l 5 2.4 l -5 2.4 l -2.4 5 l -2.4 -5 l -5 -2.4 l 5 -2.4 Z', '#f2c14e', INK, 1.6);
  s += pth('M 62 56 l 1.6 3.4 l 3.4 1.6 l -3.4 1.6 l -1.6 3.4 l -1.6 -3.4 l -3.4 -1.6 l 3.4 -1.6 Z', '#f2c14e', INK, 1.4);
  return svgDoc(96, 96, s, defs.join(''));
}

function icon(name) {
  const st = (d, sw = 4.2) => pth(d, 'none', '#fffaf0', sw);
  let s = '';
  const defs = [];
  if (name === 'pause') {
    s += rr(22, 16, 8, 32, 3, '#fffaf0', INK, 2.6);
    s += rr(34, 16, 8, 32, 3, '#fffaf0', INK, 2.6);
  } else if (name === 'play') {
    s += pth('M 24 16 L 46 32 L 24 48 Z', '#fffaf0', INK, 2.6);
  } else if (name === 'sound') {
    s += pth('M 12 26 L 20 26 L 30 16 L 30 48 L 20 38 L 12 38 Z', '#fffaf0', INK, 2.6);
    s += st('M 36 24 Q 42 32 36 40', 3.6);
    s += st('M 42 18 Q 52 32 42 46', 3.6);
  } else if (name === 'mute') {
    s += pth('M 12 26 L 20 26 L 30 16 L 30 48 L 20 38 L 12 38 Z', '#fffaf0', INK, 2.6);
    s += st('M 38 24 L 50 40 M 50 24 L 38 40', 3.8);
  } else if (name === 'gear') {
    s += circ(32, 32, 9, 'none', '#fffaf0', 3.6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      s += `<line x1="${32 + Math.cos(a) * 13}" y1="${32 + Math.sin(a) * 13}" x2="${32 + Math.cos(a) * 18}" y2="${32 + Math.sin(a) * 18}" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/>`;
    }
  } else if (name === 'close') {
    s += st('M 20 20 L 44 44 M 44 20 L 20 44', 4.6);
  } else if (name === 'rotate') {
    s += rr(20, 8, 24, 40, 5, 'none', '#fffaf0', 3.6);
    s += st('M 26 42 H 38', 3.4);
    s += st('M 46 28 Q 52 36 44 44', 3.6);
    s += pth('M 46 40 L 44 45 L 39 43', 'none', '#fffaf0', 3.6);
  } else if (name === 'home') {
    s += st('M 12 32 L 32 14 L 52 32', 4.2);
    s += st('M 18 28 V 50 H 46 V 28', 4.2);
    s += st('M 27 50 V 38 H 37 V 50', 3.6);
  } else if (name === 'retry') {
    s += st('M 48 32 A 16 16 0 1 1 40 17', 4.2);
    s += pth('M 40 8 L 42 19 L 31 20', 'none', '#fffaf0', 4.2);
  } else if (name === 'check') {
    s += st('M 14 34 L 27 46 L 50 18', 5);
  }
  return svgDoc(64, 64, s, defs.join(''));
}

/** Soft speech bubble tail/glow pieces used by in-world callouts. */
function selectRing() {
  let s = '';
  s += el(64, 32, 58, 24, 'none', '#fffaf0', 5);
  s += el(64, 32, 58, 24, 'none', '#f2c14e', 2.4, { 'stroke-dasharray': '10 9' });
  return svgDoc(128, 64, s);
}

function sliderGrabber() {
  let s = '';
  s += circ(14, 14, 11, '#f2c14e', INK, 2.6);
  s += circ(11, 11, 3.4, '#fff3c4', 'none', 0, { opacity: 0.9 });
  return svgDoc(28, 28, s);
}

export function buildUi(root, emit) {
  const out = [];
  out.push(emit('slider_grabber', sliderGrabber()));
  out.push(emit('badge_thumbs_up', thumbsBadge()));
  out.push(emit('badge_rest', restBadge()));
  out.push(emit('select_ring', selectRing()));
  for (const n of ['pause', 'play', 'sound', 'mute', 'gear', 'close', 'rotate', 'home', 'retry', 'check']) {
    out.push(emit(`icon_${n}`, icon(n)));
    out.push(emit(`icon_${n}_white`, icon(n)));
  }
  return out;
}

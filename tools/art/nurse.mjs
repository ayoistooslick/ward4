/**
 * Ward 4 — Nurse rig artwork, authored as separate cut-out parts for the
 * Godot Skeleton2D / Bone2D / AnimationPlayer rig.
 *
 * Design anchors kept in every view: short rounded auburn bob with a side
 * part, large bright blue eyes, white knee-length lab coat, magenta collared
 * top, dark charcoal skirt, pale shoes, clipboard. Origin (0,0) of the body
 * is the floor between her feet; +y is down. Parts are drawn on their own
 * small canvases with a recorded pivot so bones can rotate them cleanly.
 */
import { PAL, attrs, lin, rad, svgDoc } from './lib.mjs';

const S = 2.4;
const INK = '#3a2c3c';

const rr = (x, y, w, h, r, fill, stroke = INK, sw = S, extra = {}) =>
  `<rect ${attrs({ x, y, width: w, height: h, rx: r, fill, stroke, 'stroke-width': sw, ...extra })}/>`;
const el = (cx, cy, rx, ry, fill, stroke = INK, sw = S, extra = {}) =>
  `<ellipse ${attrs({ cx, cy, rx, ry, fill, stroke, 'stroke-width': sw, ...extra })}/>`;
const pth = (d, fill, stroke = INK, sw = S, extra = {}) =>
  `<path ${attrs({ d, fill, stroke, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra })}/>`;
const circ = (cx, cy, r, fill, stroke = INK, sw = S, extra = {}) =>
  `<circle ${attrs({ cx, cy, r, fill, stroke, 'stroke-width': sw, ...extra })}/>`;

const DEFS = [
  lin('nHair', 0, 20, 0, 120, [[0, '#b8622f'], [0.5, '#9a4f28'], [1, '#7a3a1d']]),
  lin('nHairHi', 0, 20, 0, 60, [[0, '#d98a52'], [1, '#b8622f']]),
  lin('nSkin', 0, 50, 0, 115, [[0, '#fbd3b8'], [1, '#f2b898']]),
  lin('nSkinSide', 0, 50, 0, 115, [[0, '#fbd3b8'], [1, '#e9ad8d']]),
  lin('nCoat', 0, 10, 0, 110, [[0, '#ffffff'], [0.6, '#f7f6f1'], [1, '#dfe3ec']]),
  lin('nCoatSide', 0, 10, 0, 110, [[0, '#fbfbf8'], [1, '#d6dbe6']]),
  lin('nMagenta', 0, 14, 0, 70, [[0, '#dd3f8c'], [1, '#b5266f']]),
  lin('nSkirt', 0, 0, 0, 60, [[0, '#52515f'], [1, '#3a3947']]),
  lin('nShoe', 0, 0, 0, 26, [[0, '#fbf8f2'], [1, '#d6d0c5']]),
  lin('nBoard', 0, 0, 0, 90, [[0, '#d39a5f'], [1, '#b37a43']]),
  rad('nEye', 57, 82, 8, [[0, '#8fd8ff'], [0.65, '#3f9fe6'], [1, '#2369b8']]),
];

// ── Head, front view ─────────────────────────────────────────────────────
function headFrontBase() {
  let s = '';
  // neck
  s += pth('M 61 106 L 79 106 L 81 132 Q 70 136 59 132 Z', '#f2b898', INK, S);
  s += pth('M 63 116 Q 70 122 77 116', 'none', '#d99a7c', 2, { opacity: 0.7 });
  // hair back mass (bob)
  s += pth(
    'M 22 80 C 18 42 40 16 70 16 C 102 16 122 42 118 80 C 117 98 112 114 104 122 C 98 118 92 116 88 118 C 96 108 100 96 100 82 L 40 82 C 40 96 44 108 52 118 C 46 116 40 118 36 122 C 28 112 23 98 22 80 Z',
    'url(#nHair)', INK, S,
  );
  // face
  s += pth(
    'M 41 76 C 41 56 54 46 70 46 C 86 46 99 56 99 76 C 99 96 88 112 70 114 C 52 112 41 96 41 76 Z',
    'url(#nSkin)', INK, S,
  );
  // ears
  s += el(39, 86, 5.5, 8, '#f7c9ad', INK, 2.2);
  s += el(101, 86, 5.5, 8, '#f7c9ad', INK, 2.2);
  // blush
  s += el(53, 94, 7, 4.4, '#f0897e', 'none', 0, { opacity: 0.38 });
  s += el(87, 94, 7, 4.4, '#f0897e', 'none', 0, { opacity: 0.38 });
  // nose
  s += pth('M 69 86 Q 66 92 70 93', 'none', '#c9886f', 2.2);
  // fringe / side part sweeping right
  s += pth(
    'M 70 18 C 50 18 32 34 28 60 C 30 52 38 46 46 50 C 40 56 36 64 35 74 C 44 58 58 46 74 42 C 86 46 96 54 102 68 C 102 60 100 54 98 50 C 110 52 118 62 118 76 C 124 50 108 20 70 18 Z',
    'url(#nHairHi)', INK, S,
  );
  // side locks framing the cheeks
  s += pth('M 40 62 C 32 76 32 96 40 110 C 40 98 42 86 46 76 Z', 'url(#nHair)', INK, 2.2);
  s += pth('M 100 62 C 108 76 108 96 100 110 C 100 98 98 86 94 76 Z', 'url(#nHairHi)', INK, 2.2);
  // hair shine
  s += pth('M 52 30 Q 72 22 92 32', 'none', '#e9a26a', 3.4, { opacity: 0.75 });
  s += pth('M 46 42 Q 56 34 68 32', 'none', '#f3bd8a', 2.4, { opacity: 0.6 });
  return s;
}

function eyesFront(kind) {
  let s = '';
  const eye = (cx, cy) => {
    if (kind === 'blink') {
      return pth(`M ${cx - 9} ${cy} Q ${cx} ${cy + 7} ${cx + 9} ${cy}`, 'none', INK, 3);
    }
    if (kind === 'happy') {
      return pth(`M ${cx - 9} ${cy + 2} Q ${cx} ${cy - 8} ${cx + 9} ${cy + 2}`, 'none', INK, 3.2);
    }
    const half = kind === 'focus';
    const ry = half ? 7 : 9.5;
    let e = el(cx, cy, 8.6, ry, '#ffffff', INK, 2.2);
    e += circ(cx + 0.5, cy + (half ? 1.5 : 0), 5.6, 'url(#nEye)', INK, 1.4);
    e += circ(cx + 0.5, cy + (half ? 1.5 : 0), 2.8, '#1f2d48', 'none', 0);
    e += circ(cx - 1.4, cy - 1.6 + (half ? 1.5 : 0), 1.9, '#ffffff', 'none', 0);
    e += pth(`M ${cx - 9} ${cy - 3} Q ${cx} ${cy - (half ? 6 : 11)} ${cx + 9} ${cy - 3}`, 'none', INK, 2.6);
    return e;
  };
  s += eye(57, 82);
  s += eye(83, 82);
  // brows
  if (kind === 'worried') {
    s += pth('M 47 70 Q 54 63 63 67', 'none', '#7a3a1d', 3);
    s += pth('M 93 70 Q 86 63 77 67', 'none', '#7a3a1d', 3);
  } else if (kind === 'focus') {
    s += pth('M 47 68 Q 55 66 64 71', 'none', '#7a3a1d', 3);
    s += pth('M 93 68 Q 85 66 76 71', 'none', '#7a3a1d', 3);
  } else if (kind === 'happy') {
    s += pth('M 48 67 Q 56 61 64 66', 'none', '#7a3a1d', 3);
    s += pth('M 92 67 Q 84 61 76 66', 'none', '#7a3a1d', 3);
  } else {
    s += pth('M 48 69 Q 56 65 64 69', 'none', '#7a3a1d', 2.8);
    s += pth('M 92 69 Q 84 65 76 69', 'none', '#7a3a1d', 2.8);
  }
  // mouth
  if (kind === 'happy') {
    s += pth('M 57 97 Q 70 114 83 97 Z', '#8a2f45', INK, 2.4);
    s += pth('M 62 98 Q 70 103 78 98 L 76 97 L 64 97 Z', '#ffffff', 'none', 0);
    s += pth('M 65 107 Q 70 104 75 107', 'none', '#e8705f', 2.4);
  } else if (kind === 'focus') {
    s += pth('M 64 100 Q 70 103 76 100', 'none', '#8a3a3a', 2.8);
  } else if (kind === 'worried') {
    s += pth('M 62 103 Q 70 97 78 103', 'none', '#8a3a3a', 2.8);
  } else {
    s += pth('M 60 98 Q 70 107 80 98', 'none', '#8a3a3a', 2.8);
    s += pth('M 66 104 Q 70 106 74 104', 'none', '#e8705f', 2.2, { opacity: 0.8 });
  }
  return s;
}

function faceOverlayFront(kind) {
  return svgDoc(140, 140, eyesFront(kind), DEFS.join(''));
}

// ── Head, side view (facing left) ────────────────────────────────────────
function headSideBase() {
  let s = '';
  // neck
  s += pth('M 60 108 L 80 108 L 82 132 Q 70 136 58 132 Z', '#eab091', INK, S);
  // bob: back mass
  s += pth(
    'M 46 56 C 48 30 68 16 90 18 C 112 20 124 42 120 74 C 118 96 112 114 102 124 C 96 120 90 120 86 124 L 72 118 C 86 108 92 92 92 72 Z',
    'url(#nHair)', INK, S,
  );
  // face profile
  s += pth(
    'M 48 60 C 42 68 40 76 38 82 C 36 86 38 90 44 90 C 42 94 42 98 46 100 C 46 104 50 108 56 110 C 64 114 74 114 82 108 L 84 62 Z',
    'url(#nSkinSide)', INK, S,
  );
  // ear
  s += el(72, 86, 6, 8, '#f7c9ad', INK, 2.2);
  s += pth('M 71 83 Q 75 86 72 90', 'none', '#d99a7c', 1.8);
  // cheek blush
  s += el(52, 95, 6, 4, '#f0897e', 'none', 0, { opacity: 0.38 });
  // fringe sweeping forward
  s += pth(
    'M 72 18 C 50 22 40 40 42 58 C 48 48 56 44 64 44 C 58 52 54 60 54 70 C 64 52 82 44 98 48 C 112 52 120 66 120 82 C 126 56 108 22 72 18 Z',
    'url(#nHairHi)', INK, S,
  );
  // hair lock in front of ear
  s += pth('M 76 62 C 68 74 64 92 66 112 C 72 100 80 84 82 68 Z', 'url(#nHair)', INK, 2.2);
  s += pth('M 64 34 Q 84 26 102 38', 'none', '#e9a26a', 3.2, { opacity: 0.7 });
  return s;
}

function faceOverlaySide(kind) {
  let s = '';
  const ex = 54, ey = 82;
  if (kind === 'blink') {
    s += pth(`M ${ex - 8} ${ey} Q ${ex} ${ey + 6} ${ex + 8} ${ey - 1}`, 'none', INK, 3);
  } else if (kind === 'happy') {
    s += pth(`M ${ex - 8} ${ey + 2} Q ${ex} ${ey - 7} ${ex + 8} ${ey + 1}`, 'none', INK, 3.2);
  } else {
    s += el(ex, ey, 6.2, 9, '#ffffff', INK, 2.2);
    s += circ(ex - 1, ey, 4.6, 'url(#nEye)', INK, 1.3);
    s += circ(ex - 1, ey, 2.3, '#1f2d48', 'none', 0);
    s += circ(ex - 2.4, ey - 1.8, 1.6, '#ffffff', 'none', 0);
    s += pth(`M ${ex - 8} ${ey - 4} Q ${ex - 1} ${ey - 11} ${ex + 7} ${ey - 4}`, 'none', INK, 2.6);
  }
  // brow
  if (kind === 'happy') s += pth('M 46 68 Q 54 62 62 67', 'none', '#7a3a1d', 3);
  else if (kind === 'worried') s += pth('M 46 71 Q 53 64 62 68', 'none', '#7a3a1d', 3);
  else s += pth('M 46 70 Q 54 65 62 69', 'none', '#7a3a1d', 2.8);
  // mouth
  if (kind === 'happy') {
    s += pth('M 42 97 Q 52 110 62 99 Z', '#8a2f45', INK, 2.2);
    s += pth('M 46 98 L 58 98', 'none', '#ffffff', 2.6);
  } else if (kind === 'worried') {
    s += pth('M 44 102 Q 51 98 57 102', 'none', '#8a3a3a', 2.6);
  } else {
    s += pth('M 44 98 Q 52 105 60 99', 'none', '#8a3a3a', 2.6);
  }
  return svgDoc(140, 140, s, DEFS.join(''));
}

// ── Head, back view ──────────────────────────────────────────────────────
function headBackBase() {
  let s = '';
  s += pth('M 61 108 L 79 108 L 81 132 Q 70 136 59 132 Z', '#e9ad8d', INK, S);
  s += pth(
    'M 20 80 C 16 40 40 14 70 14 C 100 14 124 40 120 80 C 120 100 114 116 104 124 C 98 120 90 120 86 124 L 54 124 C 50 120 42 120 36 124 C 26 116 20 100 20 80 Z',
    'url(#nHair)', INK, S,
  );
  // centre parting and highlights
  s += pth('M 70 16 C 66 44 68 84 70 120', 'none', '#6e3419', 2.4, { opacity: 0.7 });
  s += pth('M 36 44 Q 52 26 70 24', 'none', '#e9a26a', 3.4, { opacity: 0.65 });
  s += pth('M 104 44 Q 88 26 70 24', 'none', '#e9a26a', 3.4, { opacity: 0.55 });
  s += pth('M 36 96 Q 44 108 54 114', 'none', '#6e3419', 2.2, { opacity: 0.55 });
  s += pth('M 104 96 Q 96 108 86 114', 'none', '#6e3419', 2.2, { opacity: 0.55 });
  return svgDoc(140, 140, s, DEFS.join(''));
}

// ── Torso, front ─────────────────────────────────────────────────────────
function torsoFront() {
  let s = '';
  // neck
  s += rr(61, 0, 18, 20, 6, '#f2b898', INK, S);
  // magenta top (centre)
  s += pth('M 54 16 L 86 16 L 88 62 L 84 104 L 56 104 L 52 62 Z', 'url(#nMagenta)', INK, S);
  // collar
  s += pth('M 54 16 L 70 44 L 86 16 L 80 12 L 70 34 L 60 12 Z', '#e6579c', INK, 2.2);
  // skirt showing through the open coat below the waist
  s += pth('M 56 76 L 84 76 L 88 108 L 52 108 Z', 'url(#nSkirt)', INK, S);
  // coat: left and right front panels
  s += pth(
    'M 44 14 C 34 18 28 28 28 44 L 24 84 C 22 96 22 104 24 110 L 58 110 C 56 96 56 78 58 64 C 60 52 64 40 66 26 L 60 14 Z',
    'url(#nCoat)', INK, S,
  );
  s += pth(
    'M 96 14 C 106 18 112 28 112 44 L 116 84 C 118 96 118 104 116 110 L 82 110 C 84 96 84 78 82 64 C 80 52 76 40 74 26 L 80 14 Z',
    'url(#nCoat)', INK, S,
  );
  // lapels
  s += pth('M 60 14 L 50 34 L 58 52 L 64 30 Z', '#ffffff', INK, 2.2);
  s += pth('M 80 14 L 90 34 L 82 52 L 76 30 Z', '#ffffff', INK, 2.2);
  s += pth('M 52 32 L 57 48', 'none', '#c6cbd8', 2);
  s += pth('M 88 32 L 83 48', 'none', '#c6cbd8', 2);
  // coat shading on the right side
  s += pth('M 106 24 C 110 44 113 80 112 106 L 104 106 C 106 80 104 46 100 26 Z', '#d9deea', 'none', 0, { opacity: 0.85 });
  s += pth('M 30 84 L 34 106 L 28 106 Z', '#dfe3ee', 'none', 0, { opacity: 0.8 });
  // buttons
  s += circ(62, 72, 3.2, '#f2c14e', INK, 1.6);
  s += circ(78, 72, 3.2, '#f2c14e', INK, 1.6);
  // pocket with pen (viewer right)
  s += pth('M 88 78 L 108 78 L 108 96 L 88 96 Z', '#f2f1ec', INK, 2);
  s += pth('M 92 70 L 92 82 L 96 82 L 96 70 Z', '#5b9bd5', INK, 1.6);
  s += pth('M 88 84 L 108 84', 'none', '#b9c0cf', 1.8);
  // name badge (viewer left)
  s += rr(36, 42, 15, 10, 2, '#fbf6ea', INK, 1.6);
  s += pth('M 39 47 H 48 M 39 49.5 H 45', 'none', '#8a8fa3', 1.4);
  // coat hem line
  s += pth('M 27 106 H 55 M 85 106 H 113', 'none', '#c6cbd8', 2);
  return svgDoc(140, 118, s, DEFS.join(''));
}

// ── Torso, side (facing left) ────────────────────────────────────────────
function torsoSide() {
  let s = '';
  s += rr(50, 0, 18, 22, 6, '#eab091', INK, S);
  // magenta chest sliver
  s += pth('M 44 16 L 58 16 L 60 54 L 46 54 Z', 'url(#nMagenta)', INK, 2.2);
  s += pth('M 46 16 L 54 36 L 60 18 L 56 13 L 52 26 L 49 13 Z', '#e6579c', INK, 2);
  // skirt in the opening
  s += pth('M 42 74 L 58 74 L 58 108 L 40 108 Z', 'url(#nSkirt)', INK, S);
  // coat body
  s += pth(
    'M 50 14 C 40 16 32 24 30 38 C 28 52 28 66 28 80 C 26 94 26 102 28 110 L 84 110 C 86 96 88 78 88 58 C 88 38 84 22 74 14 Z',
    'url(#nCoatSide)', INK, S,
  );
  // front lapel
  s += pth('M 48 14 L 38 32 L 42 58 L 46 50 L 44 34 L 54 16 Z', '#ffffff', INK, 2.2);
  // back shading
  s += pth('M 78 20 C 84 40 86 78 82 106 L 76 106 C 80 78 78 44 72 24 Z', '#cfd5e2', 'none', 0, { opacity: 0.9 });
  // pocket
  s += pth('M 54 76 L 72 76 L 72 94 L 54 94 Z', '#f2f1ec', INK, 2);
  s += pth('M 54 82 L 72 82', 'none', '#b9c0cf', 1.8);
  // buttons
  s += circ(44, 66, 3, '#f2c14e', INK, 1.6);
  s += circ(45, 82, 3, '#f2c14e', INK, 1.6);
  // shoulder seam
  s += pth('M 56 20 Q 66 32 68 52', 'none', '#c6cbd8', 2.2);
  return svgDoc(110, 118, s, DEFS.join(''));
}

// ── Torso, back ──────────────────────────────────────────────────────────
function torsoBack() {
  let s = '';
  s += rr(61, 0, 18, 20, 6, '#e9ad8d', INK, S);
  // coat back
  s += pth(
    'M 44 14 C 34 18 28 28 28 44 L 24 84 C 22 96 22 104 24 110 L 116 110 C 118 104 118 96 116 84 L 112 44 C 112 28 106 18 96 14 Z',
    'url(#nCoat)', INK, S,
  );
  // centre seam and belt tab
  s += pth('M 70 26 L 70 108', 'none', '#c6cbd8', 2.2);
  s += rr(52, 62, 36, 10, 4, '#eceff5', INK, 2);
  s += circ(61, 67, 2.6, '#f2c14e', INK, 1.4);
  s += circ(79, 67, 2.6, '#f2c14e', INK, 1.4);
  // side shading
  s += pth('M 100 22 C 106 44 110 80 108 106 L 100 106 C 102 80 100 46 94 24 Z', '#d9deea', 'none', 0, { opacity: 0.85 });
  s += pth('M 40 22 C 34 44 30 80 32 106 L 40 106 C 38 80 40 46 46 24 Z', '#e3e7f0', 'none', 0, { opacity: 0.8 });
  return svgDoc(140, 118, s, DEFS.join(''));
}

// ── Skirt ────────────────────────────────────────────────────────────────
function skirt() {
  let s = '';
  s += pth('M 26 6 L 66 6 L 84 52 Q 46 60 8 52 Z', 'url(#nSkirt)', INK, S);
  s += pth('M 34 10 L 22 50 M 46 10 L 46 54 M 58 10 L 68 52', 'none', '#5f5e70', 2, { opacity: 0.7 });
  s += pth('M 32 12 Q 28 34 18 48', 'none', '#6a6a7e', 2.4, { opacity: 0.55 });
  return svgDoc(92, 64, s, DEFS.join(''));
}

// ── Limbs ────────────────────────────────────────────────────────────────
function armUpper() {
  let s = '';
  s += pth('M 6 8 C 4 22 5 36 7 48 L 27 48 C 29 36 30 22 28 8 C 24 3 10 3 6 8 Z', 'url(#nCoat)', INK, S);
  s += pth('M 22 10 C 24 24 24 38 22 46 L 26 46 C 28 36 29 22 27 10 Z', '#d9deea', 'none', 0, { opacity: 0.9 });
  s += pth('M 10 14 Q 9 28 11 42', 'none', '#ffffff', 2.4, { opacity: 0.8 });
  return svgDoc(34, 56, s, DEFS.join(''));
}
function armFore() {
  let s = '';
  s += pth('M 6 6 L 26 6 L 24 32 L 8 32 Z', 'url(#nCoat)', INK, S);
  s += pth('M 21 8 L 19 30 L 23 32 L 25 8 Z', '#d9deea', 'none', 0, { opacity: 0.9 });
  s += rr(6, 28, 20, 6, 2, '#f3f2ee', INK, 2);
  return svgDoc(32, 44, s, DEFS.join(''));
}
function hand(open = false) {
  let s = '';
  // wrist + mitten hand
  s += pth('M 10 4 L 24 4 L 25 14 C 29 18 29 28 24 32 C 18 36 12 34 9 28 C 6 22 8 14 10 12 Z', 'url(#nSkin)', INK, S);
  s += pth('M 14 20 Q 18 24 16 30', 'none', '#d99a7c', 2);
  s += pth('M 10 12 C 5 14 5 20 9 22', '#f7c9ad', INK, 2.2);
  return svgDoc(34, 40, s, DEFS.join(''));
}
function thumbHand() {
  let s = '';
  // wrist
  s += rr(9, 16, 16, 10, 4, '#f2b898', INK, S);
  // fist
  s += pth('M 4 26 C 2 36 6 46 17 46 C 28 46 32 36 30 26 C 28 20 6 20 4 26 Z', 'url(#nSkin)', INK, S);
  // fingers folded
  s += pth('M 8 30 H 26 M 8 36 H 26 M 9 42 H 25', 'none', '#d99a7c', 1.8, { opacity: 0.8 });
  // thumb pointing up
  s += pth('M 16 25 C 14 16 15 6 21 4 C 27 2 30 8 28 16 C 27 21 26 24 26 27 Z', 'url(#nSkin)', INK, S);
  s += pth('M 20 9 Q 23 8 24 11', 'none', '#e8ae90', 2);
  return svgDoc(48, 58, s, DEFS.join(''));
}

function legUpper() {
  let s = '';
  s += pth('M 5 4 L 23 4 C 24 16 23 30 21 44 L 7 44 C 5 30 4 16 5 4 Z', 'url(#nSkin)', INK, S);
  s += pth('M 18 6 C 19 18 18 32 16 42 L 20 42 C 22 30 23 16 22 6 Z', '#e5a98d', 'none', 0, { opacity: 0.85 });
  return svgDoc(28, 50, s, DEFS.join(''));
}
function legLower() {
  let s = '';
  s += pth('M 5 4 L 21 4 C 20 16 18 28 17 38 L 9 38 C 7 28 5 16 5 4 Z', 'url(#nSkin)', INK, S);
  s += pth('M 7 10 Q 13 14 19 10', 'none', '#e5a98d', 2, { opacity: 0.7 });
  s += pth('M 16 6 C 15 16 14 28 13 36 L 16 38 C 18 28 20 16 20 6 Z', '#e5a98d', 'none', 0, { opacity: 0.85 });
  return svgDoc(26, 44, s, DEFS.join(''));
}
function shoeFront() {
  let s = '';
  s += pth('M 8 6 C 6 10 4 16 6 21 C 8 26 26 26 28 21 C 30 16 28 10 26 6 Z', 'url(#nShoe)', INK, S);
  s += pth('M 6 19 Q 17 23 28 19', 'none', '#b9b2a5', 2.2);
  s += pth('M 12 9 Q 16 7 20 9', 'none', '#ffffff', 2.4, { opacity: 0.9 });
  return svgDoc(34, 28, s, DEFS.join(''));
}
function shoeSide() {
  let s = '';
  s += pth('M 38 6 L 30 6 C 28 12 22 16 14 17 C 6 18 2 20 2 23 C 2 26 10 27 20 27 L 40 27 C 44 27 46 22 44 16 L 42 8 Z', 'url(#nShoe)', INK, S);
  s += pth('M 3 23 Q 22 25 45 23', 'none', '#b9b2a5', 2.2);
  s += pth('M 12 19 Q 18 15 24 19', 'none', '#ffffff', 2.2, { opacity: 0.85 });
  return svgDoc(50, 32, s, DEFS.join(''));
}
function clipboard() {
  let s = '';
  // board
  s += rr(8, 8, 50, 72, 6, 'url(#nBoard)', INK, S);
  s += pth('M 14 20 V 72 M 20 30 V 72 M 48 30 V 72', 'none', '#a26b39', 1.8, { opacity: 0.6 });
  // paper
  s += rr(14, 16, 38, 58, 3, '#fdfaf2', INK, 2);
  // ruled lines + check marks
  for (let i = 0; i < 5; i++) {
    const y = 28 + i * 8;
    s += pth(`M 32 ${y} H 48`, 'none', '#b9b7c4', 2);
    if (i % 2 === 0) s += pth(`M 18 ${y - 2} l 3 3 l 6 -7`, 'none', '#5fa878', 2.2);
    else s += pth(`M 19 ${y} h 7`, 'none', '#d0cdd8', 2);
  }
  // metal clip
  s += rr(20, 2, 26, 14, 4, '#d7dde4', INK, 2.2);
  s += rr(26, 5, 14, 6, 2, '#9aa7b4', INK, 1.6);
  s += circ(33, 12, 3, '#f2c14e', INK, 1.4);
  // corner highlight
  s += pth('M 13 13 Q 33 9 53 13', 'none', '#ffffff', 2.2, { opacity: 0.5 });
  return svgDoc(66, 90, s, DEFS.join(''));
}

// Generic treated badge, menu icons and portrait rotate icon are authored in ui.mjs.

export function buildNurse(root, emit) {
  const meta = {};
  const add = (name, svg, w, h, px, py) => {
    meta[name] = { w, h, pivot: [px, py] };
    return emit(`nurse_${name}`, svg);
  };
  const out = [];
  out.push(add('head_front', svgDoc(140, 140, headFrontBase(), DEFS.join('')), 140, 140, 70, 126));
  out.push(add('face_open', faceOverlayFront('open'), 140, 140, 70, 126));
  out.push(add('face_blink', faceOverlayFront('blink'), 140, 140, 70, 126));
  out.push(add('face_focus', faceOverlayFront('focus'), 140, 140, 70, 126));
  out.push(add('face_happy', faceOverlayFront('happy'), 140, 140, 70, 126));
  out.push(add('face_worried', faceOverlayFront('worried'), 140, 140, 70, 126));
  out.push(add('head_side', svgDoc(140, 140, headSideBase(), DEFS.join('')), 140, 140, 70, 126));
  out.push(add('face_side_open', faceOverlaySide('open'), 140, 140, 70, 126));
  out.push(add('face_side_blink', faceOverlaySide('blink'), 140, 140, 70, 126));
  out.push(add('face_side_happy', faceOverlaySide('happy'), 140, 140, 70, 126));
  out.push(add('face_side_worried', faceOverlaySide('worried'), 140, 140, 70, 126));
  out.push(add('head_back', headBackBase(), 140, 140, 70, 126));
  out.push(add('torso_front', torsoFront(), 140, 118, 70, 64));
  out.push(add('torso_side', torsoSide(), 110, 118, 60, 64));
  out.push(add('torso_back', torsoBack(), 140, 118, 70, 64));
  out.push(add('skirt', skirt(), 92, 64, 46, 6));
  out.push(add('arm_upper', armUpper(), 34, 56, 17, 6));
  out.push(add('arm_fore', armFore(), 32, 44, 16, 6));
  out.push(add('hand', hand(), 34, 40, 17, 4));
  out.push(add('hand_thumb', thumbHand(), 48, 58, 18, 20));
  out.push(add('leg_upper', legUpper(), 28, 50, 14, 4));
  out.push(add('leg_lower', legLower(), 26, 44, 13, 4));
  out.push(add('shoe_front', shoeFront(), 34, 28, 17, 5));
  out.push(add('shoe_side', shoeSide(), 50, 32, 30, 6));
  out.push(add('clipboard', clipboard(), 66, 90, 33, 6));
  return { out, meta };
}

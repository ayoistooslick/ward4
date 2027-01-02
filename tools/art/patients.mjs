/**
 * Ward 4 — the twelve patients, each drawn as an original hand-built vector
 * illustration and split into rig layers (body, head, arms, prop and four
 * facial-expression overlays) for the Godot patient rig.
 *
 * Local design space is the 420 x 232 bed box (head on the left). Every
 * patient stays lying in their bed; each has a distinct face, hair, build,
 * pose, expression set and condition-specific prop.
 */
import { PAL, attrs, lin, rad, svgDoc } from './lib.mjs';

const W = 420;
const H = 232;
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

// ── Reusable pieces ───────────────────────────────────────────────────────
function limb(pts, w, fill, sw = S) {
  const d = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ');
  return pth(d, 'none', INK, w + sw * 2) + pth(d, 'none', fill, w);
}

/** Blanket covering the lower body; wavy top edge, folds and highlights. */
function blanket(x0, x1, yTop, yBot, opts = {}) {
  const { col = '#7d5aa6', light = '#9d7bc4', dark = '#5e4384', wave = 10, lift = 0 } = opts;
  let s = '';
  const top = yTop + lift;
  const mid = (x0 + x1) / 2;
  const d =
    `M ${x0} ${top + 6} ` +
    `C ${x0 + 6} ${top - 8} ${x0 + 26} ${top - wave} ${mid - 20} ${top - 2} ` +
    `Q ${mid} ${top + 8} ${mid + 20} ${top - 2} ` +
    `C ${x1 - 30} ${top - wave} ${x1 - 6} ${top - 6} ${x1} ${top + 12} ` +
    `C ${x1 + 8} ${top + 30} ${x1 - 2} ${yBot - 6} ${x1 - 14} ${yBot} ` +
    `Q ${x1 - 40} ${yBot - 8} ${x1 - 70} ${yBot - 2} ` +
    `Q ${mid + 10} ${yBot + 8} ${x0 + 30} ${yBot - 4} ` +
    `Q ${x0 + 8} ${yBot - 10} ${x0 - 6} ${yBot - 22} ` +
    `C ${x0 - 8} ${yBot - 40} ${x0 - 6} ${top + 20} ${x0} ${top + 6} Z`;
  s += pth(d, col, INK, S);
  // folds
  s += pth(`M ${x0 + 22} ${top + 16} Q ${x0 + 34} ${top + 42} ${x0 + 22} ${yBot - 14}`, 'none', dark, 3, { opacity: 0.65 });
  s += pth(`M ${mid - 10} ${top + 14} Q ${mid + 6} ${top + 44} ${mid - 12} ${yBot - 10}`, 'none', dark, 3, { opacity: 0.6 });
  s += pth(`M ${mid + 44} ${top + 8} Q ${mid + 58} ${top + 38} ${mid + 46} ${yBot - 16}`, 'none', dark, 2.6, { opacity: 0.55 });
  s += pth(`M ${x1 - 26} ${top + 12} Q ${x1 - 16} ${top + 36} ${x1 - 26} ${yBot - 20}`, 'none', dark, 2.6, { opacity: 0.55 });
  // highlights
  s += pth(`M ${x0 + 40} ${top + 10} Q ${mid - 10} ${top + 2} ${mid + 30} ${top + 10}`, 'none', light, 4, { opacity: 0.75 });
  s += pth(`M ${mid + 26} ${top + 24} Q ${mid + 56} ${top + 20} ${x1 - 30} ${top + 30}`, 'none', light, 3, { opacity: 0.5 });
  return s;
}

/** Gown torso for a patient lying on their back. */
function gownTorso(x0, y0, x1, y1, opts = {}) {
  const { bul = 0 } = opts;
  let s = '';
  // torso runs from shoulders (x0) to hips (x1), slightly diagonal down
  s += pth(
    `M ${x0 + 8} ${y0 - 4} C ${x0 + 30} ${y0 - 14} ${x0 + 62} ${y0 - 12} ${x0 + 88} ${y0 + 4} ` +
      `C ${x1 - 14} ${y0 + 8 + bul} ${x1 + 8} ${y0 + 26 + bul} ${x1 + 6} ${y0 + 46} ` +
      `C ${x1 + 4} ${y0 + 64} ${x1 - 20} ${y0 + 74} ${x1 - 54} ${y0 + 76} ` +
      `C ${x0 + 78} ${y1 + 6} ${x0 + 28} ${y1 + 6} ${x0 + 2} ${y1 - 2} ` +
      `C ${x0 - 8} ${y0 + 46} ${x0 - 6} ${y0 + 16} ${x0 + 8} ${y0 - 4} Z`,
    'url(#gownGrad)', INK, S,
  );
  // fold shadows + hem
  s += pth(`M ${x0 + 34} ${y0 + 8} Q ${x0 + 64} ${y0 + 30} ${x0 + 52} ${y0 + 62}`, 'none', '#5f9fc8', 3, { opacity: 0.6 });
  s += pth(`M ${x0 + 76} ${y0 + 2} Q ${x0 + 104} ${y0 + 28} ${x0 + 96} ${y0 + 64}`, 'none', '#5f9fc8', 3, { opacity: 0.5 });
  s += pth(`M ${x0 + 40} ${y0 - 6} Q ${x0 + 70} ${y0 - 4} ${x0 + 96} ${y0 + 10}`, 'none', '#cfeaf8', 4, { opacity: 0.8 });
  // neckline
  s += pth(`M ${x0 + 6} ${y0 - 2} Q ${x0 + 24} ${y0 + 12} ${x0 + 44} ${y0 - 6}`, 'none', '#5f9fc8', 2.6);
  return s;
}

/** Hand circle with finger hint. */
function handAt(x, y, r, skin, opts = {}) {
  const { fist = false } = opts;
  let s = '';
  s += circ(x, y, r, skin, INK, S);
  if (fist) {
    s += pth(`M ${x - r * 0.5} ${y - r * 0.1} h ${r} M ${x - r * 0.42} ${y + r * 0.4} h ${r * 0.84}`, 'none', '#00000055', 1.8);
  } else {
    s += pth(`M ${x - r * 0.5} ${y + r * 0.2} q ${r * 0.4} ${r * 0.3} ${r * 0.8} 0`, 'none', '#00000033', 1.8);
  }
  return s;
}

// ── Hair styles ────────────────────────────────────────────────────────────
function hairBehind(kind, cx, cy, col, light, dark) {
  let s = '';
  if (kind === 'wavy') {
    s += pth(
      `M ${cx - 46} ${cy + 26} C ${cx - 56} ${cy + 2} ${cx - 46} ${cy - 26} ${cx - 22} ${cy - 38} C ${cx - 4} ${cy - 46} ${cx + 14} ${cy - 44} ${cx + 26} ${cy - 32} ` +
        `C ${cx + 38} ${cy - 18} ${cx + 40} ${cy + 8} ${cx + 30} ${cy + 30} C ${cx + 18} ${cy + 38} ${cx - 24} ${cy + 40} ${cx - 46} ${cy + 26} Z`,
      col, INK, S,
    );
    s += pth(`M ${cx - 44} ${cy + 14} Q ${cx - 30} ${cy + 30} ${cx - 8} ${cy + 32}`, 'none', dark, 2.6, { opacity: 0.6 });
    s += pth(`M ${cx - 38} ${cy - 12} Q ${cx - 26} ${cy - 32} ${cx - 4} ${cy - 36}`, 'none', light, 3.4, { opacity: 0.7 });
  } else if (kind === 'long') {
    s += pth(
      `M ${cx - 56} ${cy + 34} C ${cx - 66} ${cy + 10} ${cx - 54} ${cy - 24} ${cx - 24} ${cy - 38} C ${cx - 2} ${cy - 46} ${cx + 16} ${cy - 42} ${cx + 26} ${cy - 30} ` +
        `C ${cx + 38} ${cy - 14} ${cx + 36} ${cy + 10} ${cx + 24} ${cy + 28} C ${cx + 4} ${cy + 42} ${cx - 30} ${cy + 46} ${cx - 56} ${cy + 34} Z`,
      col, INK, S,
    );
    s += pth(`M ${cx - 52} ${cy + 22} Q ${cx - 36} ${cy + 38} ${cx - 10} ${cy + 38}`, 'none', dark, 2.6, { opacity: 0.55 });
    s += pth(`M ${cx - 44} ${cy - 8} Q ${cx - 30} ${cy - 30} ${cx - 6} ${cy - 36}`, 'none', light, 3.6, { opacity: 0.75 });
  } else if (kind === 'braids') {
    // braid strands trailing over the pillow
    for (let i = 0; i < 2; i++) {
      const bx = cx - 34 - i * 12;
      for (let j = 0; j < 5; j++) {
        const yy = cy + 6 + j * 9 + i * 3;
        s += el(bx - j * 3 - i * 4, yy, 7, 6, col, INK, 2.2);
        s += pth(`M ${bx - j * 3 - i * 4 - 3} ${yy} q 3 2 6 0`, 'none', light, 1.8, { opacity: 0.7 });
      }
      s += el(bx - 15 - i * 5, cy + 51 + i * 3, 4, 5, '#f2c14e', INK, 1.8);
    }
  } else if (kind === 'bob') {
    s += pth(
      `M ${cx - 34} ${cy + 16} C ${cx - 38} ${cy - 18} ${cx - 20} ${cy - 40} ${cx + 2} ${cy - 40} C ${cx + 24} ${cy - 40} ${cx + 38} ${cy - 20} ${cx + 36} ${cy + 12} ` +
        `C ${cx + 34} ${cy + 26} ${cx + 26} ${cy + 34} ${cx + 18} ${cy + 36} L ${cx + 12} ${cy + 22} L ${cx - 28} ${cy + 22} Z`,
      col, INK, S,
    );
    s += pth(`M ${cx - 28} ${cy - 8} Q ${cx - 16} ${cy - 32} ${cx + 4} ${cy - 36}`, 'none', light, 3.4, { opacity: 0.7 });
  } else if (kind === 'bun') {
    s += circ(cx - 16, cy - 34, 13, col, INK, S);
    s += pth(`M ${cx - 24} ${cy - 38} q 8 -8 16 -2`, 'none', light, 2.8, { opacity: 0.7 });
  }
  return s;
}

function hairFront(kind, cx, cy, col, light, dark, extra = {}) {
  let s = '';
  const { messy = false, greyTemples = false } = extra;
  if (kind === 'curly') {
    const pts = [[-26, -16, 10], [-16, -28, 11], [-2, -34, 12], [12, -30, 11], [24, -20, 10], [28, -6, 8], [-30, -4, 8]];
    for (const [dx, dy, r] of pts) s += circ(cx + dx, cy + dy, r, col, INK, S);
    for (const [dx, dy, r] of pts.slice(1, 5)) s += pth(`M ${cx + dx - r * 0.4} ${cy + dy - r * 0.2} q ${r * 0.4} ${-r * 0.5} ${r * 0.8} 0`, 'none', light, 2.4, { opacity: 0.7 });
    return s;
  }
  if (kind === 'braids') {
    // sleek cap with a centre part
    s += pth(
      `M ${cx - 28} ${cy - 4} C ${cx - 30} ${cy - 26} ${cx - 16} ${cy - 36} ${cx} ${cy - 37} C ${cx + 18} ${cy - 37} ${cx + 31} ${cy - 24} ${cx + 28} ${cy - 2} ` +
        `C ${cx + 22} ${cy - 14} ${cx + 12} ${cy - 20} ${cx + 2} ${cy - 20} C ${cx - 12} ${cy - 20} ${cx - 22} ${cy - 12} ${cx - 28} ${cy - 4} Z`,
      col, INK, S,
    );
    s += pth(`M ${cx} ${cy - 36} Q ${cx - 2} ${cy - 24} ${cx - 2} ${cy - 16}`, 'none', dark, 2.2, { opacity: 0.7 });
    s += pth(`M ${cx - 22} ${cy - 18} Q ${cx - 12} ${cy - 32} ${cx + 4} ${cy - 34}`, 'none', light, 3.2, { opacity: 0.7 });
    return s;
  }
  // cap for short / bob / bun / long / wavy
  let cap;
  if (kind === 'short' || kind === 'wavy' || kind === 'long' || kind === 'bob' || kind === 'bun') {
    cap =
      `M ${cx - 29} ${cy - 2} C ${cx - 31} ${cy - 26} ${cx - 16} ${cy - 38} ${cx + 1} ${cy - 38} C ${cx + 20} ${cy - 38} ${cx + 32} ${cy - 24} ${cx + 29} ${cy - 2} ` +
      `C ${cx + 24} ${cy - 14} ${cx + 14} ${cy - 21} ${cx + 2} ${cy - 21} C ${cx - 11} ${cy - 22} ${cx - 22} ${cy - 14} ${cx - 29} ${cy - 2} Z`;
  }
  s += pth(cap, col, INK, S);
  if (messy) {
    s += pth(`M ${cx - 22} ${cy - 30} L ${cx - 30} ${cy - 38} L ${cx - 14} ${cy - 36} Z`, col, INK, 2.2);
    s += pth(`M ${cx + 4} ${cy - 38} L ${cx + 10} ${cy - 46} L ${cx + 16} ${cy - 34} Z`, col, INK, 2.2);
    s += pth(`M ${cx + 20} ${cy - 30} L ${cx + 30} ${cy - 34} L ${cx + 24} ${cy - 22} Z`, col, INK, 2.2);
  }
  if (greyTemples) {
    s += pth(`M ${cx - 27} ${cy - 8} q 3 -8 8 -12`, 'none', '#cfd3d8', 4, { opacity: 0.9 });
    s += pth(`M ${cx + 27} ${cy - 8} q -3 -8 -8 -12`, 'none', '#cfd3d8', 4, { opacity: 0.9 });
  }
  s += pth(`M ${cx - 20} ${cy - 26} Q ${cx - 6} ${cy - 35} ${cx + 12} ${cy - 32}`, 'none', light, 3.2, { opacity: 0.75 });
  return s;
}

// ── Face overlays ─────────────────────────────────────────────────────────
function eyeShape(kind, x, y, iris, side) {
  // side: -1 left eye, +1 right eye
  let s = '';
  if (kind === 'shut' || kind === 'dead') {
    const bend = kind === 'dead' ? 3 : 5;
    s += pth(`M ${x - 8} ${y} Q ${x} ${y + bend} ${x + 8} ${y}`, 'none', INK, 2.8);
  } else if (kind === 'squeeze') {
    s += pth(`M ${x - side * 8} ${y - 6} L ${x + side * 2} ${y} L ${x - side * 8} ${y + 6}`, 'none', INK, 2.8);
  } else if (kind === 'happy') {
    s += pth(`M ${x - 8} ${y + 2} Q ${x} ${y - 7} ${x + 8} ${y + 2}`, 'none', INK, 3);
  } else if (kind === 'half') {
    s += el(x, y + 2, 8, 7, '#ffffff', INK, 2.2);
    s += circ(x + side * 0.5, y + 3, 4.2, iris, INK, 1.2);
    s += circ(x + side * 0.5, y + 3, 2, '#1f2d48', 'none', 0);
    s += pth(`M ${x - 9} ${y - 2} Q ${x} ${y - 1} ${x + 9} ${y - 2}`, 'none', INK, 3.6);
  } else {
    const wide = kind === 'wide';
    const rx = wide ? 8.6 : 7.6;
    const ry = wide ? 9.5 : 7.6;
    s += el(x, y, rx, ry, '#ffffff', INK, 2.2);
    s += circ(x + side * 0.6, y + 0.5, wide ? 3.8 : 4.2, iris, INK, 1.2);
    s += circ(x + side * 0.6, y + 0.5, 2, '#1f2d48', 'none', 0);
    s += circ(x - 1.6 + side * 0.6, y - 1.6, 1.5, '#ffffff', 'none', 0);
    s += pth(`M ${x - rx} ${y - 2} Q ${x} ${y - ry - 2} ${x + rx} ${y - 2}`, 'none', INK, 2.4);
  }
  return s;
}

function browShape(kind, x, y, side, col) {
  if (kind === 'worry') return pth(`M ${x - side * 9} ${y - 4} Q ${x} ${y - 8} ${x + side * 8} ${y}`, 'none', col, 2.8);
  if (kind === 'pain') return pth(`M ${x - side * 9} ${y} Q ${x} ${y - 2} ${x + side * 8} ${y + 4}`, 'none', col, 2.8);
  if (kind === 'high') return pth(`M ${x - side * 8} ${y - 6} Q ${x} ${y - 10} ${x + side * 8} ${y - 5}`, 'none', col, 2.6);
  if (kind === 'flat') return pth(`M ${x - 8} ${y - 2} H ${x + 8}`, 'none', col, 2.6);
  return pth(`M ${x - 8} ${y - 2} Q ${x} ${y - 6} ${x + 8} ${y - 2}`, 'none', col, 2.6);
}

function mouthShape(kind, x, y, lip, soft = false) {
  let s = '';
  const w = 11;
  if (kind === 'smile') {
    s += pth(`M ${x - w} ${y - 2} Q ${x} ${y + 8} ${x + w} ${y - 2}`, 'none', lip, 2.8);
  } else if (kind === 'bigSmile') {
    s += pth(`M ${x - w - 1} ${y - 3} Q ${x} ${y + 13} ${x + w + 1} ${y - 3} Z`, '#8a2f45', INK, 2.2);
    s += pth(`M ${x - 7} ${y - 2} H ${x + 7}`, 'none', '#ffffff', 3);
  } else if (kind === 'flat') {
    s += pth(`M ${x - 7} ${y + 1} H ${x + 7}`, 'none', lip, 2.8);
  } else if (kind === 'frown') {
    s += pth(`M ${x - 9} ${y + 4} Q ${x} ${y - 4} ${x + 9} ${y + 4}`, 'none', lip, 2.8);
  } else if (kind === 'droop') {
    s += pth(`M ${x - 10} ${y + 3} Q ${x} ${y + 3} ${x + 10} ${y - 3}`, 'none', lip, 2.8);
  } else if (kind === 'grimace' || kind === 'wince') {
    s += pth(`M ${x - 11} ${y} Q ${x - 5} ${y - 4} ${x} ${y} Q ${x + 5} ${y + 4} ${x + 11} ${y}`, 'none', INK, 2.6);
    s += pth(`M ${x - 11} ${y} Q ${x - 5} ${y - 4} ${x} ${y} Q ${x + 5} ${y + 4} ${x + 11} ${y}`, 'none', lip, 1.6);
    if (kind === 'wince') s += pth(`M ${x - 7} ${y} H ${x + 7}`, 'none', '#ffffff', 3.4);
  } else if (kind === 'gasp' || kind === 'open' || kind === 'call') {
    const ry = kind === 'gasp' ? 9 : kind === 'call' ? 7.5 : 5.5;
    const rx = kind === 'gasp' ? 8 : 6;
    s += el(x, y + 3, rx, ry, '#7a2b3e', INK, 2.4);
    s += el(x, y + 3 + ry * 0.45, rx * 0.6, ry * 0.35, '#e8705f', 'none', 0);
  } else if (kind === 'cry') {
    s += pth(`M ${x - 10} ${y} Q ${x} ${y + 10} ${x + 10} ${y} Q ${x} ${y - 2} ${x - 10} ${y} Z`, '#7a2b3e', INK, 2.4);
  }
  return s;
}

function faceOverlay(cfg, kind) {
  const { cx, cy, rot = 0, iris = '#5a86b8', browCol = '#5a3a2a', lip = '#8a3a3a', face = {} } = cfg;
  const f = kind === 'wait' ? face.wait : kind === 'treat' ? (face.treat || { eyes: 'shut', brows: 'soft', mouth: 'smile' }) : kind === 'relief' ? (face.relief || { eyes: 'happy', brows: 'soft', mouth: 'smile' }) : (face.dead || { eyes: 'dead', brows: 'soft', mouth: 'flat' });
  let s = `<g transform="rotate(${rot} ${cx} ${cy})">`;
  const ey = cy - 1;
  s += eyeShape(f.eyes, cx - 10.5, ey, iris, -1);
  s += eyeShape(f.eyes, cx + 10.5, ey, iris, 1);
  s += browShape(f.brows || 'soft', cx - 10.5, cy - 13, -1, browCol);
  s += browShape(f.brows || 'soft', cx + 10.5, cy - 13, 1, browCol);
  s += mouthShape(f.mouth || 'flat', cx, cy + 14, lip);
  if (f.tears) {
    s += pth(`M ${cx - 19} ${cy + 4} q -3 6 0 8 q 3 -2 0 -8 Z`, '#8ed3f2', '#4c9cc4', 1.4);
    s += pth(`M ${cx + 19} ${cy + 4} q 3 6 0 8 q -3 -2 0 -8 Z`, '#8ed3f2', '#4c9cc4', 1.4);
  }
  if (f.sweat) {
    s += pth(`M ${cx + 22} ${cy - 24} q 3 6 0 9 q -3 -3 0 -9 Z`, '#bfe6f7', '#6fb2d1', 1.4);
    s += pth(`M ${cx + 30} ${cy - 12} q 2 5 0 7 q -2 -2 0 -7 Z`, '#bfe6f7', '#6fb2d1', 1.4);
  }
  if (f.flushed) {
    s += el(cx - 16, cy + 7, 7, 4.4, '#e8705f', 'none', 0, { opacity: 0.5 });
    s += el(cx + 16, cy + 7, 7, 4.4, '#e8705f', 'none', 0, { opacity: 0.5 });
  }
  s += `</g>`;
  return s;
}

// ── Head base builder ───────────────────────────────────────────────────────
function headBase(cfg) {
  const { cx, cy, rot = 0, skin, skinShade, hair, face = {}, puffy = false, stubble = null, age = false, ear = true } = cfg;
  const [hk, hcol, hlight, hdark] = hair;
  let s = '';
  // hair behind the head
  s += `<g transform="rotate(${rot} ${cx} ${cy})">`;
  s += hairBehind(hk, cx, cy, hcol, hlight, hdark);
  s += `</g>`;
  // neck toward the torso
  s += pth(`M ${cx + 12} ${cy + 20} L ${cx + 32} ${cy + 26} L ${cx + 30} ${cy + 42} L ${cx + 8} ${cy + 34} Z`, skinShade, INK, S);
  s += `<g transform="rotate(${rot} ${cx} ${cy})">`;
  // ears
  if (ear) {
    s += el(cx - (puffy ? 31 : 27), cy + 4, puffy ? 8 : 5.5, 7.5, skin, INK, 2.2);
    s += el(cx + (puffy ? 31 : 27), cy + 4, puffy ? 8 : 5.5, 7.5, skin, INK, 2.2);
  }
  // head
  if (puffy) {
    s += pth(
      `M ${cx - 32} ${cy - 2} C ${cx - 34} ${cy - 28} ${cx - 16} ${cy - 36} ${cx} ${cy - 36} C ${cx + 18} ${cy - 36} ${cx + 34} ${cy - 26} ${cx + 32} ${cy - 2} ` +
        `C ${cx + 38} ${cy + 10} ${cx + 34} ${cy + 26} ${cx + 20} ${cy + 30} C ${cx + 8} ${cy + 34} ${cx - 8} ${cy + 34} ${cx - 20} ${cy + 30} C ${cx - 34} ${cy + 26} ${cx - 38} ${cy + 10} ${cx - 32} ${cy - 2} Z`,
      skin, INK, S,
    );
    // swelling contours
    s += pth(`M ${cx - 26} ${cy + 12} Q ${cx - 18} ${cy + 24} ${cx - 8} ${cy + 22}`, 'none', skinShade, 2.4, { opacity: 0.7 });
    s += pth(`M ${cx + 26} ${cy + 12} Q ${cx + 18} ${cy + 24} ${cx + 8} ${cy + 22}`, 'none', skinShade, 2.4, { opacity: 0.7 });
  } else {
    s += el(cx, cy, 27, 29, skin, INK, S);
  }
  // stubble / beard
  if (stubble) {
    s += pth(`M ${cx - 20} ${cy + 10} Q ${cx - 16} ${cy + 30} ${cx} ${cy + 32} Q ${cx + 16} ${cy + 30} ${cx + 20} ${cy + 10} Q ${cx + 12} ${cy + 22} ${cx} ${cy + 23} Q ${cx - 12} ${cy + 22} ${cx - 20} ${cy + 10} Z`, stubble, 'none', 0, { opacity: 0.42 });
  }
  if (stubble && stubble.length > 0 && age) {
    // short beard outline
    s += pth(`M ${cx - 21} ${cy + 8} Q ${cx - 20} ${cy + 30} ${cx} ${cy + 33} Q ${cx + 20} ${cy + 30} ${cx + 21} ${cy + 8}`, 'none', stubble, 3.2, { opacity: 0.65 });
  }
  // hair front
  s += hairFront(hk, cx, cy, hcol, hlight, hdark, hair[4] || {});
  // nose + blush
  s += pth(`M ${cx + 1} ${cy + 4} Q ${cx - 3} ${cy + 9} ${cx + 2} ${cy + 10}`, 'none', skinShade, 2.4);
  s += el(cx - 16, cy + 8, 6.2, 4, '#e8705f', 'none', 0, { opacity: 0.28 });
  s += el(cx + 16, cy + 8, 6.2, 4, '#e8705f', 'none', 0, { opacity: 0.28 });
  if (age) {
    s += pth(`M ${cx - 16} ${cy + 16} q 3 2 6 0`, 'none', skinShade, 1.8, { opacity: 0.7 });
    s += pth(`M ${cx + 10} ${cy + 16} q 3 2 6 0`, 'none', skinShade, 1.8, { opacity: 0.7 });
  }
  s += `</g>`;
  return s;
}

// ── Patient cast configuration ──────────────────────────────────────────────
/**
 * Pose builders return { body, armA, armB?, prop?, pivots:{head:[x,y], armA:[x,y], armB:[x,y], prop:[x,y]} }.
 * Face config (cx, cy, rot, skin...) is per patient.
 */
const SKIN = {
  pale: ['#f6d3bd', '#e3b39a'],
  light: ['#f8d0b4', '#e5ab8c'],
  fair: ['#f7cdb2', '#e2a888'],
  tan: ['#eab992', '#cf9770'],
  brown: ['#b97c55', '#955f3f'],
  deep: ['#8f5a3f', '#6f4230'],
  dark: ['#7d4a33', '#5f3625'],
};
const IRIS = { blue: '#5b93c9', brown: '#7a5233', green: '#6a9a62', dark: '#4b382c', grey: '#7f8a99' };

const CAST = [
  // ── Shift 1 ─────────────────────────────────────────────────────────────
  {
    id: 'paul', style: 'quiet', motion: { breath: 1.5, rate: 0.36, sway: 0.5, head: 1.0, shake: 0.4 },
    hair: ['short', '#56535e', '#7d7a86', '#3d3a45', { greyTemples: true }],
    skin: SKIN.tan, iris: IRIS.brown, stubble: '#5b5450', age: true, lip: '#8a4a42',
    face: {
      wait: { eyes: 'squeeze', brows: 'pain', mouth: 'wince', sweat: true },
      treat: { eyes: 'shut', brows: 'soft', mouth: 'flat' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'smile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 112, cy = 74, rot = 4;
      b.body = '';
      // stocky torso
      b.body += gownTorso(146, 86, 296, 148, { bul: 6 });
      // legs under blanket
      b.body += blanket(236, 398, 92, 160);
      b.body += limb([[288, 136], [346, 144], [392, 140]], 26, '#6f9fc2'); // legs hint under blanket
      b.body = b.body.replace(/<path d="M 288 136[^>]*\/><path d="M 288 136[^>]*\/>/, '');
      // both hands pressed on chest (two separate arms)
      b.armA = limb([[162, 104], [180, 118], [204, 112]], 15, '#8ec5e6') + handAt(210, 110, 10, SKIN.tan[0], { fist: false });
      b.armA += pth('M 210 106 q 5 -2 7 3 M 212 111 q 5 -2 7 3', 'none', SKIN.tan[1], 1.8);
      b.armB = limb([[176, 132], [198, 130], [218, 118]], 15, '#8ec5e6') + handAt(224, 112, 10, SKIN.tan[0]);
      b.armB += pth('M 224 108 q 5 -2 7 3 M 226 113 q 5 -2 7 3', 'none', SKIN.tan[1], 1.8);
      b.pivots = { head: [132, 96], armA: [158, 100], armB: [172, 132], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.tan[0], skinShade: SKIN.tan[1], iris: IRIS.brown, browCol: '#4a4038', lip: '#8a4a42' };
    },
  },
  {
    id: 'ivan', style: 'panic', motion: { breath: 2.0, rate: 0.5, sway: 2.0, head: 2.6, shake: 1.2 },
    hair: ['short', '#7a5233', '#a5774c', '#573820', { messy: true }],
    skin: SKIN.light, iris: IRIS.brown, lip: '#8a3a3a',
    face: {
      wait: { eyes: 'wide', brows: 'worry', mouth: 'gasp', sweat: true },
      treat: { eyes: 'open', brows: 'soft', mouth: 'flat' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'bigSmile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 116, cy = 64, rot = -3;
      // propped up on elbows: raised torso
      b.body = '';
      b.body += pth('M 150 70 C 170 54 214 56 252 82 C 286 104 302 128 300 150 L 214 152 C 190 132 162 112 146 92 Z', 'url(#gownGrad)', INK, S);
      b.body += pth('M 170 76 Q 210 84 238 112', 'none', '#5f9fc8', 3, { opacity: 0.55 });
      b.body += pth('M 186 64 Q 222 72 256 98', 'none', '#cfeaf8', 4, { opacity: 0.75 });
      // blanket pushed to a lower area; bare lower leg pulled up with snake
      b.body += pth('M 286 96 C 326 84 372 96 398 118 L 396 158 L 276 156 C 268 132 272 110 286 96 Z', '#7d5aa6', INK, S);
      b.body += pth('M 300 108 Q 336 100 376 116', 'none', '#9d7bc4', 3.4, { opacity: 0.7 });
      // leg raised: bare calf sticking out to the left/up
      b.body += limb([[336, 140], [330, 112], [306, 86]], 24, SKIN.light[0]);
      b.body += pth('M 352 146 Q 366 150 380 146', 'none', '#5e4384', 3, { opacity: 0.6 });
      // arm gripping the sheet
      b.armA = limb([[216, 120], [244, 140], [282, 148]], 15, '#8ec5e6') + handAt(290, 148, 10, SKIN.light[0], { fist: true });
      b.armB = '';
      // snake prop on the calf (green-yellow, coiled with head raised)
      b.prop =
        pth('M 300 92 C 286 80 286 66 298 62 C 310 58 320 66 316 78 C 312 88 300 92 290 90', 'none', '#6fae4e', 11) +
        pth('M 300 92 C 286 80 286 66 298 62 C 310 58 320 66 316 78 C 312 88 300 92 290 90', 'none', '#b8d95a', 6) +
        pth('M 286 78 C 276 72 270 76 268 84 C 272 90 282 88 286 84 Z', '#8fbf46', INK, 2.4) +
        pth('M 290 72 Q 300 70 308 78 Q 300 90 288 88', 'none', '#4c7d3a', 2.2, { opacity: 0.7 }) +
        circ(279, 79, 1.8, '#ffe066', INK, 1) + pth('M 270 86 l -5 -2 M 270 86 l -5 2', 'none', '#d94f4f', 1.6) +
        pth('M 310 80 Q 314 86 310 90', 'none', '#d8ee7a', 2.4, { opacity: 0.8 });
      b.pivots = { head: [138, 92], armA: [212, 114], armB: [0, 0], prop: [296, 92] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.light[0], skinShade: SKIN.light[1], iris: IRIS.brown, browCol: '#5a3a22', lip: '#8a3a3a' };
    },
  },
  {
    id: 'sophie', style: 'thrash', motion: { breath: 2.6, rate: 0.7, sway: 3.6, head: 4.5, shake: 2.4 },
    hair: ['wavy', '#8a4a2c', '#b8703f', '#663218'],
    skin: SKIN.fair, iris: IRIS.brown, lip: '#8a3a3a',
    face: {
      wait: { eyes: 'squeeze', brows: 'pain', mouth: 'cry', tears: true },
      treat: { eyes: 'shut', brows: 'soft', mouth: 'flat' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'bigSmile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 104, cy = 78, rot = -9;
      b.body = '';
      // twisted torso
      b.body += pth('M 146 96 C 172 78 224 78 264 96 C 290 108 302 128 298 148 L 222 152 C 196 140 162 128 142 112 Z', 'url(#gownGrad)', INK, S);
      b.body += pth('M 170 100 Q 214 94 252 112', 'none', '#5f9fc8', 3, { opacity: 0.55 });
      b.body += pth('M 176 88 Q 214 84 244 96', 'none', '#cfeaf8', 4, { opacity: 0.75 });
      // tossed-away blanket bunched at the foot of the bed
      b.body += pth('M 322 92 C 350 84 380 94 400 112 L 398 154 C 368 162 334 158 316 148 C 312 130 312 106 322 92 Z', '#7d5aa6', INK, S);
      b.body += pth('M 332 102 Q 360 98 386 112', 'none', '#9d7bc4', 3.2, { opacity: 0.7 });
      b.body += pth('M 326 138 Q 356 146 388 142', 'none', '#5e4384', 3, { opacity: 0.6 });
      // kicked legs in gown shorts
      b.body += limb([[280, 122], [316, 116], [336, 102]], 23, '#8ec5e6');
      b.body += limb([[286, 142], [320, 136], [346, 124]], 23, '#8ec5e6');
      // clenched fists raised
      b.armA = limb([[158, 112], [152, 90], [160, 68]], 14, '#8ec5e6') + handAt(162, 60, 10, SKIN.fair[0], { fist: true });
      b.armB = limb([[190, 132], [214, 114], [230, 92]], 14, '#8ec5e6') + handAt(234, 84, 10, SKIN.fair[0], { fist: true });
      b.pivots = { head: [126, 98], armA: [156, 112], armB: [188, 132], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.fair[0], skinShade: SKIN.fair[1], iris: IRIS.brown, browCol: '#6a3a20', lip: '#8a3a3a' };
    },
  },
  {
    id: 'derek', style: 'cough', motion: { breath: 2.4, rate: 0.72, sway: 1.4, head: 2.2, shake: 1.6 },
    hair: ['short', '#2f2a2c', '#55505a', '#1c181a'],
    skin: SKIN.brown, iris: IRIS.brown, lip: '#5a2c2c',
    face: {
      wait: { eyes: 'half', brows: 'worry', mouth: 'open', flushed: true, sweat: true },
      treat: { eyes: 'half', brows: 'soft', mouth: 'flat', flushed: true },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'smile', flushed: true },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 112, cy = 78, rot = 3;
      b.body = gownTorso(148, 88, 298, 150, { bul: 2 });
      b.body += blanket(242, 398, 96, 160);
      // fist raised to mouth (coughing arm)
      b.armA = limb([[160, 118], [178, 92], [148, 96]], 15, '#8ec5e6') + handAt(140, 98, 10, SKIN.brown[0], { fist: true });
      b.armB = '';
      b.pivots = { head: [132, 100], armA: [160, 118], armB: [0, 0], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.brown[0], skinShade: SKIN.brown[1], iris: IRIS.dark, browCol: '#2a1c14', lip: '#5a2c2c' };
    },
  },
  // ── Shift 2 ─────────────────────────────────────────────────────────────
  {
    id: 'ellen', style: 'still', motion: { breath: 0.8, rate: 0.26, sway: 0.2, head: 0.5, shake: 0 },
    hair: ['bob', '#c9cdd4', '#eef1f5', '#9aa1ab'],
    skin: SKIN.pale, iris: IRIS.grey, lip: '#9a5a5a', age: true,
    face: {
      wait: { eyes: 'half', brows: 'soft', mouth: 'droop' },
      treat: { eyes: 'shut', brows: 'soft', mouth: 'droop' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'droop' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'droop' },
    },
    build(b) {
      const cx = 112, cy = 76, rot = 2;
      b.body = gownTorso(146, 86, 296, 148, { bul: 0 });
      // blanket up to the chest
      b.body += blanket(206, 398, 86, 160, { wave: 8 });
      // one arm limp on the sheet, one resting on the blanket
      b.armA = limb([[158, 116], [190, 132], [228, 140]], 15, '#8ec5e6') + handAt(236, 142, 10, SKIN.pale[0]);
      b.armB = limb([[170, 100], [196, 106], [222, 96]], 14, '#8ec5e6') + handAt(230, 92, 9.5, SKIN.pale[0]);
      b.pivots = { head: [132, 98], armA: [156, 114], armB: [168, 98], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.pale[0], skinShade: SKIN.pale[1], iris: IRIS.grey, browCol: '#8f949c', lip: '#9a5a5a' };
    },
  },
  {
    id: 'noah', style: 'wince', motion: { breath: 2.2, rate: 0.82, sway: 1.8, head: 2.0, shake: 2.2 },
    hair: ['curly', '#e2c27a', '#f6e0a8', '#bf9c55'],
    skin: SKIN.light, iris: IRIS.blue, puffy: true, lip: '#9a4a4a',
    face: {
      wait: { eyes: 'wide', brows: 'worry', mouth: 'frown', tears: true, flushed: true },
      treat: { eyes: 'half', brows: 'soft', mouth: 'flat', flushed: true },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'smile', flushed: true },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 116, cy = 68, rot = -2;
      b.body = gownTorso(150, 84, 298, 148, { bul: 2 });
      b.body += blanket(240, 398, 94, 160);
      // red welts on the bare forearms
      b.armA = limb([[160, 112], [186, 130], [220, 130]], 15, '#8ec5e6') + handAt(228, 130, 10, SKIN.light[0]);
      b.armA += el(196, 130, 4, 3, '#e8705f', '#b84c42', 1.4) + el(208, 126, 3.4, 2.8, '#e8705f', '#b84c42', 1.4) + el(214, 133, 3.2, 2.6, '#e8705f', '#b84c42', 1.4);
      b.armB = limb([[172, 96], [200, 104], [230, 98]], 14, '#8ec5e6') + handAt(238, 96, 9.5, SKIN.light[0]);
      b.armB += el(206, 102, 3.6, 2.8, '#e8705f', '#b84c42', 1.4) + el(220, 98, 3, 2.4, '#e8705f', '#b84c42', 1.4);
      b.pivots = { head: [136, 94], armA: [158, 108], armB: [170, 94], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.light[0], skinShade: SKIN.light[1], iris: IRIS.blue, browCol: '#9a7a45', lip: '#9a4a4a' };
    },
  },
  {
    id: 'claire', style: 'gasp', motion: { breath: 3.8, rate: 1.05, sway: 2.2, head: 3.0, shake: 1.4 },
    hair: ['long', '#ecd08a', '#f9e7b4', '#c9a860'],
    skin: SKIN.fair, iris: IRIS.blue, lip: '#8a3a3a',
    face: {
      wait: { eyes: 'wide', brows: 'worry', mouth: 'gasp' },
      treat: { eyes: 'shut', brows: 'soft', mouth: 'open' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'bigSmile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 128, cy = 58, rot = 4;
      // sitting up, leaning forward
      b.body = '';
      b.body += pth('M 150 72 C 164 48 204 44 240 62 C 276 80 300 112 300 146 L 226 150 C 198 128 168 108 144 92 Z', 'url(#gownGrad)', INK, S);
      b.body += pth('M 174 64 Q 214 70 248 96', 'none', '#5f9fc8', 3, { opacity: 0.55 });
      b.body += pth('M 180 54 Q 216 58 246 78', 'none', '#cfeaf8', 4, { opacity: 0.75 });
      // blanket pooled at her waist
      b.body += blanket(278, 400, 110, 160, { wave: 8 });
      b.body += pth('M 282 122 Q 320 112 356 124', 'none', '#9d7bc4', 3, { opacity: 0.6 });
      // both hands clutching her chest
      b.armA = limb([[156, 92], [178, 102], [200, 92]], 14, '#8ec5e6') + handAt(206, 88, 10, SKIN.fair[0]);
      b.armB = limb([[176, 118], [200, 116], [222, 100]], 14, '#8ec5e6') + handAt(228, 94, 9.6, SKIN.fair[0]);
      b.pivots = { head: [150, 84], armA: [154, 90], armB: [174, 116], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.fair[0], skinShade: SKIN.fair[1], iris: IRIS.blue, browCol: '#b08a4a', lip: '#8a3a3a' };
    },
  },
  {
    id: 'marcus', style: 'curl', motion: { breath: 1.6, rate: 0.4, sway: 1.8, head: 1.6, shake: 0.6 },
    hair: ['short', '#6b4a30', '#8f6a45', '#4a2f1c'],
    skin: SKIN.tan, iris: IRIS.brown, stubble: '#4a3626', lip: '#7a3a32',
    face: {
      wait: { eyes: 'squeeze', brows: 'pain', mouth: 'grimace' },
      treat: { eyes: 'shut', brows: 'soft', mouth: 'flat' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'smile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 112, cy = 80, rot = 8;
      // curled on his side: rounded back and drawn-up knees
      b.body = '';
      b.body += pth('M 146 96 C 166 74 214 72 252 92 C 292 92 330 88 350 108 C 364 124 350 156 318 158 L 222 156 C 190 144 158 130 140 116 Z', 'url(#gownGrad)', INK, S);
      b.body += pth('M 170 92 Q 208 86 242 102', 'none', '#5f9fc8', 3, { opacity: 0.55 });
      b.body += pth('M 176 82 Q 210 80 238 92', 'none', '#cfeaf8', 4, { opacity: 0.75 });
      // blanket over the drawn-up knees
      b.body += pth('M 252 110 C 286 92 346 92 378 110 C 392 122 390 152 372 158 L 258 158 C 244 146 244 122 252 110 Z', '#7d5aa6', INK, S);
      b.body += pth('M 290 102 Q 330 102 360 116', 'none', '#9d7bc4', 3.4, { opacity: 0.7 });
      b.body += pth('M 292 116 Q 322 126 352 120', 'none', '#5e4384', 3, { opacity: 0.6 });
      // arms hugging his stomach
      b.armA = limb([[162, 116], [190, 130], [224, 128]], 15, '#8ec5e6') + handAt(232, 126, 10, SKIN.tan[0]);
      b.armB = limb([[168, 98], [196, 110], [220, 110]], 14, '#8ec5e6') + handAt(226, 108, 9.5, SKIN.tan[0]);
      b.pivots = { head: [134, 100], armA: [160, 114], armB: [166, 96], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.tan[0], skinShade: SKIN.tan[1], iris: IRIS.brown, browCol: '#4a2f1c', lip: '#7a3a32' };
    },
  },
  // ── Shift 3 ─────────────────────────────────────────────────────────────
  {
    id: 'grace', style: 'still', motion: { breath: 0.9, rate: 0.28, sway: 0.3, head: 0.8, shake: 0 },
    hair: ['bun', '#d7d9de', '#f4f5f8', '#a8acb4'],
    skin: SKIN.pale, iris: IRIS.grey, lip: '#9a6262', age: true,
    face: {
      wait: { eyes: 'half', brows: 'worry', mouth: 'flat' },
      treat: { eyes: 'shut', brows: 'soft', mouth: 'flat' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'smile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 112, cy = 76, rot = 2;
      b.body = gownTorso(146, 86, 296, 148, { bul: 0 });
      b.body += blanket(204, 398, 86, 160, { wave: 8 });
      // one hand resting weakly against her temple
      b.armA = limb([[160, 108], [144, 96], [128, 100]], 14, '#8ec5e6') + handAt(122, 100, 10, SKIN.pale[0]);
      b.armB = limb([[170, 122], [200, 134], [236, 136]], 15, '#8ec5e6') + handAt(244, 136, 10, SKIN.pale[0]);
      b.pivots = { head: [132, 98], armA: [158, 106], armB: [168, 120], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.pale[0], skinShade: SKIN.pale[1], iris: IRIS.grey, browCol: '#9a9ea6', lip: '#9a6262' };
    },
  },
  {
    id: 'leo', style: 'gasp', motion: { breath: 3.2, rate: 0.95, sway: 1.6, head: 3.0, shake: 1.2 },
    hair: ['short', '#b8935a', '#dcb778', '#8d6b3a', { messy: true }],
    skin: SKIN.light, iris: IRIS.green, lip: '#8a3a3a',
    face: {
      wait: { eyes: 'wide', brows: 'worry', mouth: 'gasp', sweat: true },
      treat: { eyes: 'open', brows: 'soft', mouth: 'open' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'bigSmile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 130, cy = 56, rot = 2;
      // sitting upright, shoulders hunched and raised
      b.body = '';
      b.body += pth('M 154 66 C 166 42 204 38 236 54 C 270 70 296 106 298 146 L 226 150 C 198 126 170 106 148 90 Z', 'url(#gownGrad)', INK, S);
      b.body += pth('M 168 56 C 182 46 204 46 220 56', 'none', '#5f9fc8', 3, { opacity: 0.65 });
      b.body += pth('M 176 70 Q 214 74 246 98', 'none', '#5f9fc8', 3, { opacity: 0.55 });
      b.body += pth('M 184 52 Q 216 54 244 74', 'none', '#cfeaf8', 4, { opacity: 0.75 });
      b.body += blanket(280, 400, 108, 160, { wave: 8 });
      b.body += pth('M 286 120 Q 322 112 356 122', 'none', '#9d7bc4', 3, { opacity: 0.6 });
      // one hand clutching his throat
      b.armA = limb([[158, 96], [170, 76], [148, 86]], 14, '#8ec5e6') + handAt(142, 88, 10, SKIN.light[0]);
      b.armB = limb([[178, 122], [202, 120], [226, 106]], 14, '#8ec5e6') + handAt(232, 102, 9.5, SKIN.light[0]);
      b.pivots = { head: [152, 82], armA: [156, 94], armB: [176, 120], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.light[0], skinShade: SKIN.light[1], iris: IRIS.green, browCol: '#7a5a30', lip: '#8a3a3a' };
    },
  },
  {
    id: 'amara', style: 'quiet', motion: { breath: 1.8, rate: 0.34, sway: 1.4, head: 3.0, shake: 0.4 },
    hair: ['braids', '#2b2320', '#4d403a', '#181311'],
    skin: SKIN.deep, iris: IRIS.dark, lip: '#5a2c34',
    face: {
      wait: { eyes: 'half', brows: 'worry', mouth: 'flat' },
      treat: { eyes: 'shut', brows: 'soft', mouth: 'flat' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'smile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 108, cy = 84, rot = 12;
      b.body = gownTorso(144, 94, 296, 152, { bul: 0 });
      b.body += blanket(232, 398, 100, 160, { wave: 9 });
      // one arm raised limply, asking for help
      b.armA = limb([[166, 116], [158, 90], [140, 66]], 14, '#8ec5e6') + handAt(136, 58, 10, SKIN.deep[0]);
      b.armA += pth('M 130 52 v 8 M 135 50 v 8 M 140 52 v 8', 'none', SKIN.deep[1], 2);
      b.armB = limb([[176, 130], [204, 138], [236, 136]], 15, '#8ec5e6') + handAt(244, 136, 10, SKIN.deep[0]);
      b.pivots = { head: [128, 104], armA: [164, 114], armB: [174, 128], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.deep[0], skinShade: SKIN.deep[1], iris: IRIS.dark, browCol: '#1e1614', lip: '#5a2c34' };
    },
  },
  {
    id: 'ben', style: 'wince', motion: { breath: 1.8, rate: 0.46, sway: 1.4, head: 2.2, shake: 1.0 },
    hair: ['short', '#a57a4c', '#c99a68', '#7c5630', { messy: true }],
    skin: SKIN.fair, iris: IRIS.blue, lip: '#8a3a3a',
    face: {
      wait: { eyes: 'squeeze', brows: 'pain', mouth: 'call' },
      treat: { eyes: 'shut', brows: 'soft', mouth: 'flat' },
      relief: { eyes: 'happy', brows: 'soft', mouth: 'bigSmile' },
      dead: { eyes: 'dead', brows: 'soft', mouth: 'flat' },
    },
    build(b) {
      const cx = 112, cy = 76, rot = -3;
      b.body = gownTorso(148, 86, 298, 150, { bul: 2 });
      b.body += blanket(240, 398, 96, 160);
      // holding one forearm against his chest with the other hand
      b.armA = limb([[160, 114], [176, 122], [200, 108]], 15, '#8ec5e6') + handAt(206, 102, 10, SKIN.fair[0]);
      // injured forearm wrapped in a white cast, cradled against his chest
      b.armB = limb([[202, 98], [190, 114], [196, 132]], 15, '#f3f1ea');
      b.armB += pth('M 196 100 Q 186 114 192 130', 'none', '#ffffff', 4, { opacity: 0.9 });
      b.armB += pth('M 198 104 l -9 3 M 194 110 l -9 3 M 190 116 l -9 3 M 190 122 l -8 3 M 192 128 l -8 3', 'none', '#c9c3b6', 2);
      b.armB += pth('M 186 112 Q 180 118 186 126', 'none', '#d9d2c7', 1.8);
      b.pivots = { head: [132, 98], armA: [158, 112], armB: [184, 94], prop: [0, 0] };
      b.faceCfg = { cx, cy, rot, skin: SKIN.fair[0], skinShade: SKIN.fair[1], iris: IRIS.blue, browCol: '#7c5630', lip: '#8a3a3a' };
    },
  },
];

const DEFS = [
  lin('gownGrad', 0, 60, 0, 160, [[0, '#b9def4'], [0.5, '#8ec5e6'], [1, '#6aa8d0']]),
];

export const PATIENT_ART_IDS = CAST.map((c) => c.id);

export function buildPatients(root, emit) {
  const meta = {};
  const out = [];
  for (const c of CAST) {
    const b = { body: '', armA: '', armB: '', prop: '', pivots: {} };
    c.build(b);
    const head = headBase({ ...b.faceCfg, hair: c.hair, puffy: !!c.puffy, stubble: c.stubble || null, age: !!c.age });
    const wrap = (inner) => svgDoc(W, H, inner, DEFS.join(''));
    out.push(emit(`patient_${c.id}_body`, wrap(b.body)));
    out.push(emit(`patient_${c.id}_head`, wrap(head)));
    out.push(emit(`patient_${c.id}_arm_a`, wrap(b.armA)));
    if (b.armB) out.push(emit(`patient_${c.id}_arm_b`, wrap(b.armB)));
    if (b.prop) out.push(emit(`patient_${c.id}_prop`, wrap(b.prop)));
    for (const kind of ['wait', 'treat', 'relief', 'dead']) {
      const fcfg = { ...b.faceCfg, face: c.face };
      out.push(emit(`patient_${c.id}_face_${kind}`, wrap(faceOverlay(fcfg, kind))));
    }
    meta[c.id] = {
      style: c.style,
      motion: c.motion,
      pivots: b.pivots,
      hasArmB: !!b.armB,
      hasProp: !!b.prop,
    };
  }
  return { out, meta };
}

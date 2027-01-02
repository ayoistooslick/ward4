/**
 * Ward 4 — the ward room, authored from individual illustrated components:
 * walls, wainscot, floor tiles, window with blinds, doors, medical equipment,
 * furniture, curtains and window light. No single generated room image.
 */
import { PAL, attrs, lin, rad, svgDoc } from './lib.mjs';

const S = 2.2; // outline weight

function rr(x, y, w, h, r, fill, stroke = PAL.ink, sw = S, extra = {}) {
  return `<rect ${attrs({ x, y, width: w, height: h, rx: r, fill, stroke, 'stroke-width': sw, ...extra })}/>`;
}
function el(cx, cy, rx, ry, fill, stroke = PAL.ink, sw = S, extra = {}) {
  return `<ellipse ${attrs({ cx, cy, rx, ry, fill, stroke, 'stroke-width': sw, ...extra })}/>`;
}
function pth(d, fill, stroke = PAL.ink, sw = S, extra = {}) {
  return `<path ${attrs({ d, fill, stroke, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra })}/>`;
}

function wallAndFloor() {
  const defs = [
    lin('wallGrad', 0, 0, 0, 150, [[0, '#f3ead9'], [1, '#e9dcc6']]),
    lin('wainsGrad', 0, 106, 0, 150, [[0, '#b3d2c6'], [1, '#93b9ae']]),
    lin('floorGrad', 0, 150, 0, 720, [[0, '#f4dfc6'], [0.55, '#f0d5b5'], [1, '#e4c49f']]),
    lin('winSky', 500, 18, 800, 112, [[0, '#bfe3f2'], [0.6, '#e8f4f1'], [1, '#fdf3d8']]),
    lin('doorGrad', 0, 0, 0, 1, [[0, '#e7b782'], [1, '#d39c64']]),
    lin('glassGrad', 0, 0, 0, 1, [[0, '#d9f1f7'], [1, '#a8d4e2']]),
  ];

  let s = '';
  // Upper wall
  s += `<rect x="0" y="0" width="1280" height="152" fill="url(#wallGrad)"/>`;
  // subtle wall shading patches
  s += `<rect x="0" y="0" width="1280" height="26" fill="#000" opacity="0.06"/>`;
  s += `<rect x="0" y="0" width="90" height="152" fill="#000" opacity="0.04"/>`;
  s += `<rect x="1190" y="0" width="90" height="152" fill="#000" opacity="0.04"/>`;

  // Wainscot panel band
  s += `<rect x="0" y="104" width="1280" height="48" fill="url(#wainsGrad)"/>`;
  s += `<rect x="0" y="102" width="1280" height="6" fill="${PAL.trim}" stroke="${PAL.inkSoft}" stroke-width="1.6"/>`;
  for (let x = 40; x < 1280; x += 84) {
    s += `<rect x="${x}" y="114" width="60" height="28" rx="4" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>`;
  }
  // Wall base + transition shadow onto the floor
  s += `<rect x="0" y="148" width="1280" height="10" fill="#cdb89c"/>`;
  s += `<rect x="0" y="148" width="1280" height="10" fill="none" stroke="${PAL.ink}" stroke-width="2.4"/>`;

  // Floor
  s += `<rect x="0" y="158" width="1280" height="562" fill="url(#floorGrad)"/>`;
  // tiled floor
  const tileW = 86;
  const tileH = 74;
  const rows = Math.ceil((720 - 158) / tileH);
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c < 16; c++) {
      const x = c * tileW + (r % 2 ? tileW / 2 : 0);
      const y = 158 + r * tileH;
      const alt = (r + c) % 2 === 0;
      s += `<rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" fill="${alt ? '#f3dcc0' : '#ebcfaa'}" opacity="${alt ? 0.55 : 0.5}"/>`;
    }
  }
  // tile grout lines
  for (let r = 0; r <= rows; r++) {
    const y = 158 + r * tileH;
    s += `<line x1="0" y1="${y}" x2="1280" y2="${y}" stroke="#c9a67e" stroke-width="1.6" opacity="0.55"/>`;
  }
  for (let c = -1; c < 17; c++) {
    s += `<line x1="${c * tileW}" y1="158" x2="${c * tileW + 14}" y2="720" stroke="#c9a67e" stroke-width="1.6" opacity="0.4"/>`;
  }
  // gentle floor edge shading
  s += `<rect x="0" y="158" width="1280" height="40" fill="#7a5a3a" opacity="0.06"/>`;
  s += `<rect x="0" y="650" width="1280" height="70" fill="#7a5a3a" opacity="0.05"/>`;
  return { s, defs };
}

function windowUnit() {
  let s = '';
  // Outer recess shadow
  s += rr(486, 10, 328, 112, 10, '#d8c9b0', PAL.ink, S);
  // Frame
  s += rr(492, 14, 316, 100, 8, '#fdf8ec', PAL.ink, S);
  // Glass
  s += rr(504, 24, 292, 78, 5, 'url(#winSky)', PAL.inkSoft, 2);
  // Simple outdoor hints: soft clouds + distant trees
  s += `<g clip-path="url(#winClip)">`;
  s += el(560, 52, 34, 13, '#ffffff', 'none', 0, { opacity: 0.85 });
  s += el(586, 46, 22, 11, '#ffffff', 'none', 0, { opacity: 0.85 });
  s += el(722, 44, 28, 11, '#ffffff', 'none', 0, { opacity: 0.8 });
  s += el(744, 50, 20, 9, '#ffffff', 'none', 0, { opacity: 0.8 });
  s += pth('M 504 102 Q 540 70 580 92 Q 610 74 650 98 Q 690 80 730 100 Q 760 84 796 100 L 796 102 Z', '#a8d3a0', 'none', 0, { opacity: 0.85 });
  s += pth('M 504 102 Q 560 88 620 100 Q 680 90 740 101 Q 770 96 796 102 Z', '#84bd8d', 'none', 0, { opacity: 0.8 });
  // Blind slats pulled halfway down
  for (let i = 0; i < 13; i++) {
    const y = 25 + i * 4.2;
    s += `<rect x="505" y="${y}" width="290" height="3" fill="#f6ead0" stroke="#c9b38c" stroke-width="0.8"/>`;
  }
  s += `</g>`;
  // Mullions
  s += `<rect x="646" y="24" width="8" height="80" fill="#fdf8ec" stroke="${PAL.inkSoft}" stroke-width="1.6"/>`;
  s += `<rect x="504" y="60" width="292" height="6" fill="#fdf8ec" stroke="${PAL.inkSoft}" stroke-width="1.4"/>`;
  // Blind cord
  s += pth('M 782 28 L 782 76', 'none', '#c9b38c', 1.8);
  s += el(782, 79, 3.4, 4.4, '#f2e3c5', PAL.inkSoft, 1.4);
  // Sill
  s += rr(480, 112, 340, 12, 5, '#fbf6ea', PAL.ink, S);
  s += `<rect x="488" y="119" width="324" height="4" fill="#d9cdb8" opacity="0.8"/>`;
  return s;
}

function door(x, mirrored = false) {
  let s = '';
  s += rr(x - 6, 12, 104, 140, 8, '#eadbc3', PAL.ink, S);
  s += rr(x, 20, 92, 132, 6, 'url(#doorGrad)', PAL.ink, S);
  // panel lines
  s += rr(x + 12, 32, 68, 46, 4, '#f0c594', '#b07d48', 1.8);
  s += rr(x + 12, 90, 68, 50, 4, '#f0c594', '#b07d48', 1.8);
  // glass window
  s += rr(x + 30, 42, 32, 28, 4, 'url(#glassGrad)', PAL.inkSoft, 1.8);
  s += pth(`M ${x + 36} 48 L ${x + 48} 48 L ${x + 38} 64 L ${x + 34} 64 Z`, '#ffffff', 'none', 0, { opacity: 0.6 });
  // handle
  const hx = mirrored ? x + 12 : x + 80;
  s += rr(hx - 4, 84, 8, 20, 4, '#d8dee6', PAL.ink, 1.8);
  s += el(hx, 90, 5, 5, '#f2c14e', PAL.ink, 1.6);
  return s;
}

function poster(x, y, w, h, variant) {
  let s = '';
  s += rr(x, y, w, h, 5, '#fbf6ea', PAL.ink, 2);
  s += rr(x + 6, y + 6, w - 12, 16, 3, variant === 0 ? '#8fc7b8' : '#f0b27a', 'none', 0);
  if (variant === 0) {
    // hand-washing style poster with bubbles
    s += el(x + w * 0.34, y + h * 0.58, 12, 12, '#bfe3f2', PAL.inkSoft, 1.6);
    s += el(x + w * 0.62, y + h * 0.68, 9, 9, '#bfe3f2', PAL.inkSoft, 1.6);
    s += el(x + w * 0.58, y + h * 0.46, 6, 6, '#dff2f8', PAL.inkSoft, 1.4);
    s += pth(`M ${x + 10} ${y + h - 12} h ${w - 20}`, 'none', '#b9ad98', 2);
  } else {
    // calm ward chart with a little heart
    s += pth(`M ${x + w / 2} ${y + h * 0.72} C ${x + w * 0.2} ${y + h * 0.52}, ${x + w * 0.36} ${y + h * 0.34}, ${x + w / 2} ${y + h * 0.5} C ${x + w * 0.64} ${y + h * 0.34}, ${x + w * 0.8} ${y + h * 0.52}, ${x + w / 2} ${y + h * 0.72} Z`, '#e8705f', PAL.ink, 1.6);
    s += pth(`M ${x + 10} ${y + h - 12} h ${w - 20}`, 'none', '#b9ad98', 2);
  }
  return s;
}

function medicineShelf(x, y) {
  let s = '';
  s += rr(x, y, 104, 96, 7, '#b9cfdc', PAL.ink, S);
  s += rr(x + 6, y + 6, 92, 84, 4, '#d7e4ec', PAL.inkSoft, 1.8);
  // shelves
  for (const yy of [y + 34, y + 60]) {
    s += `<rect x="${x + 8}" y="${yy}" width="88" height="5" rx="2" fill="#9db4c4" stroke="${PAL.inkSoft}" stroke-width="1.4"/>`;
  }
  // supplies
  const boxCols = ['#e8705f', '#f2c14e', '#8fc7b8', '#fbf6ea', '#ae8bd4'];
  for (let i = 0; i < 4; i++) {
    const bx = x + 12 + i * 21;
    s += rr(bx, y + 12, 16, 21, 3, boxCols[i % 5], PAL.inkSoft, 1.5);
    s += `<rect x="${bx + 3}" y="${y + 18}" width="10" height="5" rx="1.5" fill="#ffffff" opacity="0.7"/>`;
  }
  for (let i = 0; i < 3; i++) {
    const bx = x + 14 + i * 28;
    s += rr(bx, y + 42, 22, 17, 3, boxCols[(i + 2) % 5], PAL.inkSoft, 1.5);
  }
  s += rr(x + 14, y + 68, 34, 20, 4, '#fbf6ea', PAL.inkSoft, 1.5);
  s += rr(x + 56, y + 68, 34, 20, 4, '#f2c14e', PAL.inkSoft, 1.5);
  return s;
}

function vitalsMonitor(x, y) {
  let s = '';
  // pole / cart
  s += rr(x + 18, y + 52, 44, 40, 6, '#cfdbe4', PAL.ink, S);
  s += rr(x + 24, y + 62, 32, 9, 3, '#9db4c4', PAL.inkSoft, 1.4);
  s += rr(x + 24, y + 76, 32, 9, 3, '#9db4c4', PAL.inkSoft, 1.4);
  s += el(x + 28, y + 96, 7, 7, '#5c6b7a', PAL.ink, 2);
  s += el(x + 52, y + 96, 7, 7, '#5c6b7a', PAL.ink, 2);
  // screen
  s += rr(x, y, 80, 58, 8, '#e9f0f4', PAL.ink, S);
  s += rr(x + 6, y + 6, 68, 40, 5, PAL.screen, PAL.ink, 1.8);
  // waveform + vitals
  s += pth(`M ${x + 12} ${y + 28} l 8 0 l 4 -11 l 5 20 l 5 -14 l 4 5 l 10 0 l 4 -8 l 4 8 l 12 0`, 'none', '#7ee0a8', 2.2);
  s += `<circle cx="${x + 62}" cy="${y + 16}" r="4" fill="#f2c14e"/>`;
  s += el(x + 40, y + 56, 4, 4, '#7ee0a8', 'none', 0);
  // cables
  s += pth(`M ${x + 10} ${y + 58} q -8 16 6 24`, 'none', '#5c6b7a', 2);
  return s;
}

function ivStand(x, y) {
  let s = '';
  s += pth(`M ${x + 24} ${y + 22} L ${x + 24} ${y + 104}`, 'none', '#8fa0b0', 4);
  s += pth(`M ${x + 24} ${y + 22} L ${x + 24} ${y + 104}`, 'none', '#dfe7ee', 1.4);
  // hook
  s += pth(`M ${x + 24} ${y + 22} q 0 -10 -12 -10 M ${x + 24} ${y + 22} q 0 -10 12 -10`, 'none', '#8fa0b0', 3);
  // bag
  s += rr(x + 2, y - 4, 20, 34, 6, '#e3f4f7', PAL.ink, 2, { opacity: 0.95 });
  s += `<rect x="${x + 5}" y="${y + 8}" width="14" height="18" rx="4" fill="#9bd9e8" opacity="0.85"/>`;
  s += pth(`M ${x + 12} ${y + 30} q 0 16 14 22`, 'none', '#a7e3ef', 2);
  // base with wheels
  s += pth(`M ${x + 6} ${y + 104} L ${x + 42} ${y + 104}`, 'none', '#8fa0b0', 6, { 'stroke-linecap': 'round' });
  s += el(x + 8, y + 108, 5, 5, '#5c6b7a', PAL.ink, 1.8);
  s += el(x + 40, y + 108, 5, 5, '#5c6b7a', PAL.ink, 1.8);
  s += el(x + 24, y + 108, 5, 5, '#5c6b7a', PAL.ink, 1.8);
  return s;
}

function wallClock(cx, cy, r) {
  let s = '';
  s += el(cx, cy, r + 4, r + 4, '#d9cdb8', PAL.ink, S);
  s += el(cx, cy, r, r, '#fbf6ea', PAL.ink, 2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = r - 5;
    const r2 = r - (i % 3 === 0 ? 11 : 8);
    s += `<line x1="${cx + Math.sin(a) * r1}" y1="${cy - Math.cos(a) * r1}" x2="${cx + Math.sin(a) * r2}" y2="${cy - Math.cos(a) * r2}" stroke="${PAL.inkSoft}" stroke-width="${i % 3 === 0 ? 2.6 : 1.6}" stroke-linecap="round"/>`;
  }
  s += `<line x1="${cx}" y1="${cy}" x2="${cx - r * 0.32}" y2="${cy - r * 0.42}" stroke="${PAL.ink}" stroke-width="3.4" stroke-linecap="round"/>`;
  s += `<line x1="${cx}" y1="${cy}" x2="${cx + r * 0.46}" y2="${cy - r * 0.18}" stroke="${PAL.ink}" stroke-width="2.6" stroke-linecap="round"/>`;
  s += el(cx, cy, 3.4, 3.4, PAL.coral, PAL.ink, 1.6);
  return s;
}

function plant(x, y) {
  let s = '';
  // pot on the floor line (y is pot top)
  s += pth(`M ${x + 8} ${y + 2} L ${x + 50} ${y + 2} L ${x + 44} ${y + 46} L ${x + 14} ${y + 46} Z`, '#e8a37c', PAL.ink, S);
  s += rr(x + 5, y - 3, 48, 10, 4, '#f2b994', PAL.ink, S);
  // leaves
  const leaves = [
    [29, -6, -38, 38, 13, '#6fa878'], [30, -4, -12, 46, 12, '#5e9870'], [28, -6, 22, 40, 12, '#7fb887'],
    [24, -2, -58, 30, 11, '#62a072'], [34, -2, 52, 30, 11, '#6fa878'], [30, -8, 6, 52, 10, '#8dc292'],
  ];
  for (const [lx, ly, ang, len, wd, col] of leaves) {
    s += `<g transform="translate(${x + lx} ${y + ly}) rotate(${ang})">`;
    s += pth(`M 0 0 C ${-wd} ${-len * 0.4}, ${-wd * 0.7} ${-len * 0.8}, 0 ${-len} C ${wd * 0.7} ${-len * 0.8}, ${wd} ${-len * 0.4}, 0 0 Z`, col, PAL.ink, 2);
    s += pth(`M 0 -4 L 0 ${-len + 6}`, 'none', '#3f7752', 1.6, { opacity: 0.7 });
    s += `</g>`;
  }
  return s;
}

function cabinet(x, y, w, h) {
  let s = '';
  s += rr(x, y, w, h, 7, '#b9cfdc', PAL.ink, S);
  s += `<rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="4" fill="#d7e4ec"/>`;
  // doors
  s += `<line x1="${x + w / 2}" y1="${y + 5}" x2="${x + w / 2}" y2="${y + h - 5}" stroke="${PAL.ink}" stroke-width="2"/>`;
  s += rr(x + w / 2 - 10, y + h * 0.42, 5, 18, 2.5, '#8fa0b0', PAL.ink, 1.4);
  s += rr(x + w / 2 + 5, y + h * 0.42, 5, 18, 2.5, '#8fa0b0', PAL.ink, 1.4);
  // label clip
  s += rr(x + w / 2 - 16, y + 12, 32, 10, 3, '#fbf6ea', PAL.inkSoft, 1.4);
  s += rr(x + 10, y + 16, 8, 10, 2, '#8fc7b8', 'none', 0);
  s += rr(x + w - 22, y + 16, 8, 10, 2, '#f0b27a', 'none', 0);
  return s;
}

function utilityCart(x, y) {
  let s = '';
  s += rr(x, y, 72, 70, 8, '#cfdbe4', PAL.ink, S);
  s += rr(x + 6, y + 8, 60, 22, 4, '#b7c9d6', PAL.inkSoft, 1.6);
  s += rr(x + 6, y + 38, 60, 24, 4, '#b7c9d6', PAL.inkSoft, 1.6);
  // supplies on top
  s += rr(x + 6, y - 22, 20, 24, 3, '#e8705f', PAL.ink, 2);
  s += rr(x + 30, y - 16, 16, 18, 3, '#fbf6ea', PAL.ink, 2);
  s += rr(x + 48, y - 26, 18, 28, 3, '#8fc7b8', PAL.ink, 2);
  s += `<rect x="${x + 51}" y="${y - 18}" width="12" height="5" rx="1.5" fill="#fff" opacity="0.7"/>`;
  // wheels
  s += el(x + 12, y + 76, 6, 6, '#5c6b7a', PAL.ink, 2);
  s += el(x + 60, y + 76, 6, 6, '#5c6b7a', PAL.ink, 2);
  return s;
}

function gasPanel(x, y) {
  let s = '';
  s += rr(x, y, 62, 26, 5, '#e9eef2', PAL.ink, 2);
  s += el(x + 13, y + 13, 6, 6, '#8fc7b8', PAL.ink, 1.6);
  s += el(x + 31, y + 13, 6, 6, '#f2c14e', PAL.ink, 1.6);
  s += el(x + 49, y + 13, 6, 6, '#8ec5e6', PAL.ink, 1.6);
  return s;
}

function bin(x, y) {
  let s = '';
  s += pth(`M ${x} ${y} L ${x + 24} ${y} L ${x + 21} ${y + 30} L ${x + 3} ${y + 30} Z`, '#dcdfe6', PAL.ink, 2);
  s += rr(x - 2, y - 3, 28, 6, 3, '#c4c9d4', PAL.ink, 2);
  s += pth(`M ${x + 8} ${y + 6} v 18 M ${x + 16} ${y + 6} v 18`, 'none', '#aab0bd', 1.6);
  return s;
}

function stool(x, y) {
  let s = '';
  s += el(x + 26, y + 14, 30, 16, '#ae8bd4', PAL.ink, S);
  s += el(x + 26, y + 10, 26, 12, '#c3a3e4', PAL.inkSoft, 1.8);
  s += pth(`M ${x + 26} ${y + 22} L ${x + 26} ${y + 52}`, 'none', '#8fa0b0', 5);
  s += pth(`M ${x + 26} ${y + 22} L ${x + 26} ${y + 52}`, 'none', '#dfe7ee', 1.6);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    s += `<line x1="${x + 26}" y1="${y + 52}" x2="${x + 26 + Math.cos(a) * 22}" y2="${y + 52 + Math.sin(a) * 9 + 4}" stroke="#8fa0b0" stroke-width="4" stroke-linecap="round"/>`;
    s += el(x + 26 + Math.cos(a) * 22, y + 54 + Math.sin(a) * 9, 4, 4, '#5c6b7a', PAL.ink, 1.4);
  }
  return s;
}

function ceilingRail() {
  let s = '';
  s += `<rect x="0" y="0" width="1280" height="7" fill="#cfd7de" stroke="${PAL.inkSoft}" stroke-width="1.6"/>`;
  for (let x = 20; x < 1280; x += 46) {
    s += el(x, 9, 2.6, 2.6, '#93a3b3', 'none', 0);
  }
  return s;
}

/** Curtains layer: window curtains + gathered corner privacy curtains. */
function curtains() {
  let s = '';
  const cur = (x, y, w, h, col, colShade, colLight) => {
    let c = '';
    c += pth(`M ${x} ${y} L ${x + w} ${y} L ${x + w - 4} ${y + h} Q ${x + w / 2} ${y + h + 8} ${x + 4} ${y + h} Z`, col, PAL.ink, S);
    for (let i = 1; i < 5; i++) {
      const fx = x + (w * i) / 5;
      c += pth(`M ${fx} ${y + 3} Q ${fx - 4} ${y + h * 0.5} ${fx + 2} ${y + h - 2}`, 'none', colShade, 2.2, { opacity: 0.7 });
    }
    c += pth(`M ${x + 6} ${y + 4} Q ${x + w * 0.22} ${y + h * 0.5} ${x + 8} ${y + h - 4}`, 'none', colLight, 3, { opacity: 0.6 });
    return c;
  };
  // window curtains on a rod
  s += rr(468, 10, 364, 7, 3.5, '#c9b38c', PAL.ink, 2);
  s += el(462, 13, 6, 6, '#c9b38c', PAL.ink, 2);
  s += el(838, 13, 6, 6, '#c9b38c', PAL.ink, 2);
  s += cur(470, 16, 36, 100, '#7fb7ad', '#5b968c', '#a7d6cc');
  s += cur(794, 16, 36, 100, '#7fb7ad', '#5b968c', '#a7d6cc');
  // gathered privacy curtains at the far corners
  s += cur(-8, 8, 44, 138, '#8fc1b6', '#69a094', '#b9dfd5');
  s += cur(1244, 8, 44, 138, '#8fc1b6', '#69a094', '#b9dfd5');
  // tie-backs
  s += rr(470, 92, 34, 7, 3.5, '#f2c14e', PAL.ink, 1.8);
  s += rr(796, 92, 34, 7, 3.5, '#f2c14e', PAL.ink, 1.8);
  return s;
}

/** Soft window light falling across the floor, rendered as a separate overlay. */
function lightLayer() {
  let s = '';
  const defs = [
    lin('shaft', 0, 120, 0, 720, [[0, '#fff3cf', 0.5], [0.55, '#ffefc4', 0.2], [1, '#ffe9b8', 0.04]]),
  ];
  // main shaft
  s += `<g opacity="0.9">`;
  s += pth('M 506 122 L 794 122 L 1090 720 L 330 720 Z', 'url(#shaft)', 'none', 0);
  // two brighter panes
  s += pth('M 512 124 L 646 124 L 760 720 L 470 720 Z', '#fff6dc', 'none', 0, { opacity: 0.16 });
  s += pth('M 654 124 L 790 124 L 1010 720 L 770 720 Z', '#fff6dc', 'none', 0, { opacity: 0.16 });
  s += `</g>`;
  return { s, defs };
}

function floorDetails() {
  let s = '';
  // subtle scuff marks and a floor drain
  s += el(1010, 590, 26, 12, '#d8bd9b', '#b99570', 1.6);
  s += pth('M 996 590 h 28 M 1010 584 v 12', 'none', '#a98763', 2);
  s += pth('M 590 470 q 14 -6 28 0', 'none', '#c7a67e', 2, { opacity: 0.6 });
  // small floor cable along wall under window
  s += pth('M 420 150 q 30 8 60 2', 'none', '#9aa7b4', 3, { opacity: 0.7 });
  return s;
}

export function buildWard(root, emit) {
  const results = [];

  // ── Base room ──────────────────────────────────────────────────────────
  {
    const { s: wf, defs } = wallAndFloor();
    let s = wf;
    s += floorDetails();
    s += ceilingRail();
    s += windowUnit();
    s += `<clipPath id="winClip"><rect x="505" y="25" width="290" height="76" rx="4"/></clipPath>`;
    // left wall equipment
    s += door(20);
    s += poster(140, 20, 62, 68, 0);
    s += gasPanel(140, 116);
    s += medicineShelf(216, 44);
    // near the window
    s += vitalsMonitor(386, 78);
    s += ivStand(446, 46);
    s += bin(476, 120);
    // right of the window
    s += cabinet(838, 44, 70, 102);
    s += plant(908, 118);
    // right wall
    s += wallClock(1082, 50, 22);
    s += poster(1040, 88, 54, 60, 1);
    s += utilityCart(1132, 168);
    s += door(1180, true);
    s += stool(1034, 286);
    // bed-head gas outlets on top wall (behind top beds)
    s += gasPanel(238, 120);
    s += gasPanel(712, 120);
    const defsAll = defs.join('') +
      lin('glassGrad', 0, 0, 0, 1, [[0, '#d9f1f7'], [1, '#a8d4e2']]) +
      lin('doorGrad', 0, 0, 0, 1, [[0, '#e7b782'], [1, '#d39c64']]);
    results.push(emit('ward_bg', svgDoc(1280, 720, s, defsAll)));
  }

  // ── Curtains overlay ──────────────────────────────────────────────────
  results.push(emit('ward_curtains', svgDoc(1280, 720, curtains())));

  // ── Light overlay ─────────────────────────────────────────────────────
  {
    const { s, defs } = lightLayer();
    results.push(emit('ward_light', svgDoc(1280, 720, s, defs.join(''))));
  }

  return results;
}

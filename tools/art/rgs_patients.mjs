/**
 * Ward 4 — RGS_Dev vector-character patient heads.
 *
 * The twelve patients' heads are built from the CC0 "Free CC0 Modular
 * Animated Vector Characters 2D" pack by RGS_Dev (see
 * godot/assets/credits/ASSET_CREDITS.md). Head, hair, eyes and mouth parts are
 * recoloured with a palette ramp and combined with hand-authored SVG hair and
 * face overlays (long hair, bun, braids, curls, cap, beard, moustache, glasses,
 * freckles are part of the pack's head2, sweat, welts, age lines).
 *
 * Output: godot/assets/art/patient_<id>_head.png plus one full head image per
 * expression: face_blink, face_react, face_treat, face_relief, face_dead.
 * All images share the 840x464 patient canvas so the rig can cross-fade them.
 *
 * Usage: node tools/art/rgs_patients.mjs
 */
import { Resvg } from '@resvg/resvg-js';
import { PNG } from 'pngjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PARTS = join(ROOT, 'source-assets', 'rgs-modular-characters', 'selected');
const ART = join(ROOT, 'godot', 'assets', 'art');
const SRC = join(ROOT, 'godot', 'art_src', 'rgs');

const S = 2.4; // patient canvas scale (matches patients.mjs)
const CW = 840;
const CH = 464;
const INK = [27, 20, 33];
const CROP = { x: 690, y: 980, w: 620, h: 680 };
const HEAD_C = { x: 1015, y: 1395 };
const HEAD_W = 66; // local units for the 434 px RGS head circle
const SCALE = (HEAD_W * S) / 434;
const CROP_W = Math.round(CROP.w * SCALE);
const CROP_H = Math.round(CROP.h * SCALE);

// ── palette helpers ────────────────────────────────────────────────────────
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));

function rampBitmap(partPath, light, shadow, white) {
  const png = PNG.sync.read(readFileSync(partPath));
  const out = new PNG({ width: png.width, height: png.height });
  for (let i = 0; i < png.data.length; i += 4) {
    const a = png.data[i + 3];
    if (a === 0) {
      out.data[i + 3] = 0;
      continue;
    }
    const lum = (0.299 * png.data[i] + 0.587 * png.data[i + 1] + 0.114 * png.data[i + 2]) / 255;
    let c;
    if (lum <= 0.02) c = INK;
    else if (lum <= 0.655) c = mix(INK, shadow, lum / 0.655);
    else if (lum <= 0.937) c = mix(shadow, light, (lum - 0.655) / 0.282);
    else c = mix(light, white, Math.min(1, (lum - 0.937) / 0.063));
    out.data[i] = c[0];
    out.data[i + 1] = c[1];
    out.data[i + 2] = c[2];
    out.data[i + 3] = a;
  }
  return out;
}

function inkBitmap(partPath, onlyInk = true) {
  // Mouth parts: keep the pack's white teeth/highlights, tint pure black with our ink.
  const png = PNG.sync.read(readFileSync(partPath));
  const out = new PNG({ width: png.width, height: png.height });
  for (let i = 0; i < png.data.length; i += 4) {
    const a = png.data[i + 3];
    if (a === 0) {
      out.data[i + 3] = 0;
      continue;
    }
    const lum = (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3;
    const c = onlyInk && lum < 128 ? INK : [255, 253, 248];
    out.data[i] = c[0];
    out.data[i + 1] = c[1];
    out.data[i + 2] = c[2];
    out.data[i + 3] = a;
  }
  return out;
}

function partBitmap(kind, name, palette, mode) {
  const p = join(PARTS, kind, name, 'idle_0.png');
  if (!existsSync(p)) throw new Error(`missing RGS part ${kind}/${name}`);
  if (mode === 'mouth') return inkBitmap(p, true);
  if (mode === 'eyes') return rampBitmap(p, [255, 254, 250], [226, 228, 240], [255, 255, 255]);
  if (mode === 'hair') {
    const light = hex(palette.hair[0]);
    const shade = hex(palette.hair[1]);
    return rampBitmap(p, light, shade, mix(light, [255, 255, 255], 0.45));
  }
  const light = hex(palette.skin[0]);
  const shade = hex(palette.skin[1]);
  return rampBitmap(p, light, shade, mix(light, [255, 255, 255], 0.5));
}

function sampleBitmap(bmp, sx, sy) {
  // box-filtered downscale of the 2048 RGS canvas onto the 840x464 patient canvas
  // params: scale s, crop origin (cx0, cy0), destination origin (dx0, dy0)
  return { bmp, ...sx, ...sy };
}

// ── SVG overlays (authored in RGS canvas coordinates) ───────────────────────
const OVB = `${CROP.x} ${CROP.y} ${CROP.w} ${CROP.h}`;
function overlaySvg(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CROP.w}" height="${CROP.h}" viewBox="${OVB}">${body}</svg>`;
}
function renderOverlay(svg) {
  const r = new Resvg(svg, {
    fitTo: { mode: 'width', value: CROP_W },
    background: undefined,
    font: { loadSystemFonts: false },
    shapeRendering: 2,
    imageRendering: 0,
  });
  return PNG.sync.read(r.render().asPng());
}

const P = (d, fill, stroke = `rgb(${INK})`, sw = 16, extra = '') =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
const E = (cx, cy, rx, ry, fill, stroke = `rgb(${INK})`, sw = 16, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
const C = (cx, cy, r, fill, stroke = `rgb(${INK})`, sw = 16, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;

// Overlays are drawn under/over the pack's parts. `hairL`/`hairD` are the
// patient's hair colours, `skinD` the skin shade.
function overlayDefs(patient, part) {
  const hl = patient.hair[0];
  const hd = patient.hair[1];
  let s = '';
  switch (part) {
    case 'longWave': // long wavy hair spilling onto the pillow (under head)
      s += P(
        'M 900 1140 C 770 1190 686 1310 694 1450 C 700 1570 764 1652 852 1664 C 946 1674 1024 1626 1010 1556 C 998 1496 922 1456 902 1376 C 886 1300 902 1210 950 1150 Z',
        hl, `rgb(${INK})`, 18,
      );
      s += P('M 792 1310 C 742 1390 740 1520 792 1634', 'none', hd, 14, 'opacity="0.75"');
      s += P('M 760 1300 C 902 1244 950 1310 894 1396', 'none', hd, 12, 'opacity="0.7"');
      s += P('M 856 1600 C 920 1626 960 1596 966 1556', 'none', hd, 12, 'opacity="0.6"');
      break;
    case 'curlsTop': {
      // short curls along the crown
      const pts = [
        [836, 1322, 46], [874, 1258, 48], [930, 1212, 50], [1000, 1194, 52],
        [1070, 1196, 50], [1136, 1218, 48], [1188, 1262, 46], [1214, 1322, 42],
      ];
      for (const [x, y, r] of pts) s += C(x, y, r, hl, `rgb(${INK})`, 16);
      for (const [x, y, r] of pts.slice(1, 7)) s += P(`M ${x - r * 0.45} ${y - 4} q ${r * 0.45} ${-r * 0.42} ${r * 0.9} 0`, 'none', hd, 10, 'opacity="0.6"');
      break;
    }
    case 'shortCap': // neat side-parted short hair over the crown
      s += P(
        'M 800 1338 C 800 1196 892 1102 1014 1096 C 1136 1092 1234 1176 1238 1310 C 1226 1252 1180 1212 1110 1204 C 1030 1196 950 1220 892 1272 C 858 1302 824 1330 800 1338 Z',
        hl, `rgb(${INK})`, 16,
      );
      s += P('M 1000 1128 C 1040 1180 1030 1250 990 1292', 'none', hd, 12, 'opacity="0.7"');
      s += P('M 1090 1120 C 1130 1160 1140 1210 1120 1250', 'none', hd, 12, 'opacity="0.55"');
      break;
    case 'bun': // hair bun on top-back
      s += C(878, 1104, 82, hl, `rgb(${INK})`, 16);
      s += P('M 818 1084 C 846 1044 912 1042 936 1086', 'none', hd, 12, 'opacity="0.7"');
      s += P('M 834 1130 C 862 1150 900 1146 920 1122', 'none', hd, 12, 'opacity="0.55"');
      break;
    case 'braids': { // locs trailing over the pillow
      for (let k = 0; k < 3; k++) {
        const bx = 820 - k * 26;
        for (let j = 0; j < 5; j++) {
          const x = bx - j * 26 - k * 8;
          const y = 1330 + j * 62 + k * 14;
          s += E(x, y, 32, 30, hl, `rgb(${INK})`, 15);
          s += P(`M ${x - 14} ${y - 4} q 14 10 28 -2`, 'none', hd, 9, 'opacity="0.65"');
        }
      }
      break;
    }
    case 'beard':
      s += P(
        'M 972 1470 C 962 1570 1026 1652 1108 1656 C 1190 1652 1228 1570 1206 1470 C 1196 1534 1168 1570 1110 1574 C 1048 1570 1000 1534 972 1470 Z',
        hd, `rgb(${INK})`, 16,
      );
      s += P('M 1020 1580 q 20 18 48 18 M 1140 1602 q 26 -2 44 -22', 'none', hd === '#1f1817' ? '#4a3a36' : hl, 10, 'opacity="0.5"');
      break;
    case 'moustache':
      s += P(
        'M 1006 1490 C 1026 1468 1062 1470 1080 1486 C 1098 1470 1136 1468 1156 1490 C 1154 1512 1124 1518 1094 1506 C 1080 1514 1064 1514 1050 1506 C 1024 1518 1008 1510 1006 1490 Z',
        hd, `rgb(${INK})`, 15,
      );
      break;
    case 'glasses':
      s += `<circle cx="1008" cy="1398" r="66" fill="rgba(255,255,255,0.16)" stroke="rgb(${INK})" stroke-width="14"/>`;
      s += `<circle cx="1158" cy="1396" r="62" fill="rgba(255,255,255,0.16)" stroke="rgb(${INK})" stroke-width="14"/>`;
      s += P('M 1072 1390 Q 1084 1378 1098 1388', 'none', `rgb(${INK})`, 13);
      s += P('M 1218 1380 L 1252 1360', 'none', `rgb(${INK})`, 13);
      s += P('M 986 1378 q 16 -14 34 -8', 'none', '#ffffff', 8, 'opacity="0.7"');
      break;
    case 'blush':
      s += E(968, 1490, 36, 24, '#e2604f', 'none', 0, 'opacity="0.45"');
      s += E(1192, 1488, 34, 22, '#e2604f', 'none', 0, 'opacity="0.45"');
      break;
    case 'welts':
      s += E(1166, 1456, 30, 24, '#d9534a', '#b93c33', 8, 'opacity="0.55"');
      s += E(1210, 1420, 20, 17, '#d9534a', '#b93c33', 7, 'opacity="0.5"');
      s += E(952, 1420, 24, 18, '#d9534a', '#b93c33', 7, 'opacity="0.5"');
      s += E(1080, 1310, 18, 12, '#d9534a', 'none', 0, 'opacity="0.35"');
      break;
    case 'ageLines':
      s += P('M 1032 1284 q 26 -10 54 -2 M 1042 1310 q 22 -8 44 -2', 'none', patient.skin[1], 9, 'opacity="0.8"');
      s += P('M 1228 1372 l 22 -14 M 1230 1392 l 26 0 M 1228 1410 l 22 14', 'none', patient.skin[1], 8, 'opacity="0.75"');
      s += P('M 1000 1548 q 18 14 40 12 M 1180 1548 q -16 14 -38 12', 'none', patient.skin[1], 8, 'opacity="0.65"');
      break;
    case 'sweat':
      s += P('M 1226 1286 C 1248 1318 1252 1342 1226 1348 C 1200 1342 1204 1318 1226 1286 Z', '#bfe6f8', '#5d9dc4', 9);
      s += P('M 1218 1316 q 4 12 12 16', 'none', '#ffffff', 7, 'opacity="0.8"');
      break;
    case 'closedEyes': // resting closed eyelids drawn over the eye area
      s += E(1014, 1394, 72, 82, patient.skin[0], 'none', 0);
      s += E(1160, 1393, 60, 78, patient.skin[0], 'none', 0);
      s += P('M 976 1388 Q 1012 1422 1048 1388', 'none', `rgb(${INK})`, 17);
      s += P('M 1128 1390 Q 1158 1418 1190 1390', 'none', `rgb(${INK})`, 17);
      break;
    case 'stubble':
      s += P('M 980 1490 C 974 1566 1022 1628 1108 1632 C 1194 1628 1234 1566 1220 1490 C 1206 1548 1170 1582 1108 1584 C 1046 1582 1002 1548 980 1490 Z', patient.hair[1], 'none', 0, 'opacity="0.32"');
      break;
    default:
      throw new Error(`unknown overlay ${part}`);
  }
  return s;
}

// Layer order for a head:
//   under overlays -> head -> hair -> over hair -> face extras -> eyes -> glasses -> mouth
// (sweat/blush/welts/ageLines can sit above the mouth or below; we place them below the mouth)
const UNDER = new Set(['longWave']);
const AFTER_HAIR = new Set(['curlsTop', 'shortCap', 'bun', 'braids']);
const BEFORE_MOUTH = new Set(['beard', 'moustache', 'blush', 'welts', 'ageLines', 'sweat', 'stubble']);

// ── patient recipes ─────────────────────────────────────────────────────────
// order: the pack hair part used; overlays: SVG parts; eyes/mouth per expression.
const PATIENTS = {
  paul: {
    head: 'head1', hairPart: 'hair1', skin: ['#efbc91', '#c78a5c'], hair: ['#7b675c', '#514239'],
    overlays: ['moustache', 'ageLines'],
    exprs: { wait: ['eyes1', 'mouth1'], blink: ['eyes4', 'mouth1'], react: ['eyes1', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  ivan: {
    head: 'head1', hairPart: 'hair1', skin: ['#f8d5b6', '#d2a17d'], hair: ['#332d38', '#1c1822'],
    overlays: ['sweat'],
    exprs: { wait: ['eyes1', 'mouth7'], blink: ['eyes4', 'mouth7'], react: ['eyes1', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  sophie: {
    head: 'head2', hairPart: 'hair2', skin: ['#f9d2b8', '#d8a383'], hair: ['#b5502e', '#7c3320'],
    overlays: ['longWave', 'sweat'],
    exprs: { wait: ['eyes3', 'mouth6'], blink: ['eyes4', 'mouth6'], react: ['eyes3', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  derek: {
    head: 'head1', hairPart: null, skin: ['#8f5a3c', '#5f3927'], hair: ['#2b2422', '#151011'],
    overlays: ['curlsTop', 'blush', 'sweat'],
    exprs: { wait: ['eyes1', 'mouth6'], blink: ['eyes4', 'mouth6'], react: ['eyes1', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  ellen: {
    head: 'head1', hairPart: 'hair2', skin: ['#f5d7c0', '#d3ab90'], hair: ['#cfd2d9', '#9599a5'],
    overlays: ['ageLines'],
    exprs: { wait: ['eyes5', 'mouth1'], blink: ['eyes4', 'mouth1'], react: ['eyes1', 'mouth1'], treat: ['eyes4', 'mouth1'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth1'] },
  },
  noah: {
    head: 'head2', hairPart: 'hair1', skin: ['#f9d7bc', '#d5a787'], hair: ['#e2b25e', '#a9783a'],
    overlays: ['welts', 'sweat'],
    exprs: { wait: ['eyes1', 'mouth7'], blink: ['eyes4', 'mouth7'], react: ['eyes1', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  claire: {
    head: 'head1', hairPart: 'hair2', skin: ['#f5ceb1', '#d09f7e'], hair: ['#4c3830', '#2b1f1b'],
    overlays: ['bun', 'sweat'],
    exprs: { wait: ['eyes1', 'mouth7'], blink: ['eyes4', 'mouth7'], react: ['eyes1', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  marcus: {
    head: 'head1', hairPart: 'hair1', skin: ['#c98e66', '#95603e'], hair: ['#352b2a', '#1f1817'],
    overlays: ['beard', 'moustache'],
    exprs: { wait: ['eyes1', 'mouth1'], blink: ['eyes4', 'mouth1'], react: ['eyes1', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  grace: {
    head: 'head1', hairPart: null, skin: ['#f6ddc9', '#d3b39b'], hair: ['#e3e4e8', '#a9abb5'],
    overlays: ['curlsTop', 'ageLines', 'glasses'],
    exprs: { wait: ['eyes5', 'mouth1'], blink: [null, 'mouth1', 'closed'], react: ['eyes1', 'mouth1'], treat: ['eyes4', 'mouth1'], relief: ['eyes4', 'mouth4'], dead: [null, 'mouth2', 'closed'] },
  },
  leo: {
    head: 'head2', hairPart: 'hair1', skin: ['#f7d3b5', '#d0a284'], hair: ['#d8662c', '#9a3f1a'],
    overlays: ['sweat'],
    exprs: { wait: ['eyes1', 'mouth7'], blink: ['eyes4', 'mouth7'], react: ['eyes1', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  amara: {
    head: 'head1', hairPart: 'hair3', skin: ['#7f4c34', '#512d1e'], hair: ['#2a2220', '#141010'],
    overlays: ['braids'],
    exprs: { wait: ['eyes6', 'mouth1'], blink: ['eyes4', 'mouth1'], react: ['eyes6', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
  ben: {
    head: 'head1', hairPart: null, skin: ['#f2c59d', '#c9915f'], hair: ['#a9793f', '#775127'],
    overlays: ['shortCap', 'stubble'],
    exprs: { wait: ['eyes3', 'mouth6'], blink: ['eyes4', 'mouth6'], react: ['eyes3', 'mouth7'], treat: ['eyes4', 'mouth2'], relief: ['eyes4', 'mouth4'], dead: ['eyes4', 'mouth2'] },
  },
};

// ── compositor ──────────────────────────────────────────────────────────────
function canvasFromBitmap(bmp, cropPx) {
  // Extract the [cropPx] region of the 2048 canvas and downscale to CROP_W x CROP_H
  // with an area-average box filter, returning {w,h,data} RGBA float-ready Uint8.
  // Simpler: build a PNG of the crop region, then embed it in an SVG so resvg
  // performs high-quality downscaling onto the final patient canvas.
  const tmp = new PNG({ width: cropPx.w, height: cropPx.h });
  PNG.bitblt(bmp, tmp, cropPx.x, cropPx.y, cropPx.w, cropPx.h, 0, 0);
  return tmp;
}

function resample(tmp, dw, dh) {
  // High quality downscale using resvg: draw the crop as an embedded image.
  const pngBuf = PNG.sync.write(tmp);
  const b64 = pngBuf.toString('base64');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${dw}" height="${dh}" viewBox="0 0 ${tmp.width} ${tmp.height}">` +
    `<image width="${tmp.width}" height="${tmp.height}" xlink:href="data:image/png;base64,${b64}"/></svg>`;
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: dw }, font: { loadSystemFonts: false }, imageRendering: 0 });
  return PNG.sync.read(r.render().asPng());
}

let cropPx = null;
function getCropPx() {
  if (cropPx) return cropPx;
  const first = PNG.sync.read(readFileSync(join(PARTS, 'Heads', 'head1', 'idle_0.png')));
  cropPx = { x: first.width / 2048 > 1 ? 0 : 0 };
  // RGS canvases are 2048x2048; crop directly in canvas units.
  cropPx = { x: CROP.x, y: CROP.y, w: CROP.w, h: CROP.h };
  return cropPx;
}

/** Compose one head image (crop downscaled to CROP_W x CROP_H) as RGBA buffer. */
function composeHead(patient, exprKey, writeOverlaySvg = null) {
  const [exprEyes, mouthPart] = patient.exprs[exprKey];
  // Blinking and the resting (dead) face use hand-drawn closed eyelids instead
  // of a pack eye part, so a blink reads as a blink, not a scowl.
  const closed = exprKey === 'blink' || exprKey === 'dead';
  const eyePart = closed ? null : exprEyes;
  const layer = (kind, name, mode) => canvasFromBitmap(partBitmap(kind, name, patient, mode), getCropPx());
  const overlaysUnder = patient.overlays.filter((o) => UNDER.has(o));
  const overlaysAfterHair = patient.overlays.filter((o) => AFTER_HAIR.has(o));
  const overlaysMid = patient.overlays.filter((o) => BEFORE_MOUTH.has(o));
  const overlaysLast = patient.overlays.filter((o) => o === 'glasses');

  const svgFor = (names) => overlaySvg(names.map((n) => overlayDefs(patient, n)).join(''));
  const layers = [];
  if (overlaysUnder.length) layers.push(resample(renderOverlay(svgFor(overlaysUnder)), CROP_W, CROP_H));
  layers.push(resample(layer('Heads', patient.head, 'head'), CROP_W, CROP_H));
  if (patient.hairPart) layers.push(resample(layer('Hairs', patient.hairPart, 'hair'), CROP_W, CROP_H));
  if (overlaysAfterHair.length) layers.push(resample(renderOverlay(svgFor(overlaysAfterHair)), CROP_W, CROP_H));
  if (closed) layers.push(resample(renderOverlay(svgFor(['closedEyes'])), CROP_W, CROP_H));
  if (overlaysMid.length) layers.push(resample(renderOverlay(svgFor(overlaysMid)), CROP_W, CROP_H));
  if (eyePart) layers.push(resample(layer('Eyes', eyePart, 'eyes'), CROP_W, CROP_H));
  if (overlaysLast.length) layers.push(resample(renderOverlay(svgFor(overlaysLast)), CROP_W, CROP_H));
  layers.push(resample(layer('Mouths', mouthPart, 'mouth'), CROP_W, CROP_H));

  if (writeOverlaySvg) {
    const all = [...overlaysUnder, ...overlaysAfterHair, ...overlaysMid, ...overlaysLast];
    if (all.length) writeFileSync(writeOverlaySvg, svgFor(all));
  }

  // composite
  const out = new PNG({ width: CROP_W, height: CROP_H });
  for (const l of layers) {
    if (l.width !== CROP_W || l.height !== CROP_H) throw new Error(`layer size mismatch ${l.width}x${l.height}`);
    for (let i = 0; i < out.data.length; i += 4) {
      const sa = l.data[i + 3] / 255;
      if (sa === 0) continue;
      const da = out.data[i + 3] / 255;
      const oa = sa + da * (1 - sa);
      for (let k = 0; k < 3; k++) {
        out.data[i + k] = Math.round((l.data[i + k] * sa + out.data[i + k] * da * (1 - sa)) / oa);
      }
      out.data[i + 3] = Math.round(oa * 255);
    }
  }
  return out;
}

function pasteOnCanvas(headPng, pivot) {
  const canvas = new PNG({ width: CW, height: CH });
  // Head centre in local units = pivot + (-39, -33) (matches the old head shell).
  const cx = (pivot[0] - 39) * S;
  const cy = (pivot[1] - 33) * S;
  const cropHeadX = (HEAD_C.x - CROP.x) * SCALE;
  const cropHeadY = (HEAD_C.y - CROP.y) * SCALE;
  const ox = Math.round(cx - cropHeadX);
  const oy = Math.round(cy - cropHeadY);

  // soft ground shadow under the head on the pillow (kept subtle so the head
  // sits on the pillow like the body art does)
  for (let y = 0; y < CH; y++) {
    for (let x = 0; x < CW; x++) {
      const px = x - ox;
      const py = y - oy;
      if (px < 0 || py < 0 || px >= headPng.width || py >= headPng.height) continue;
      const si = (py * headPng.width + px) * 4;
      const a = headPng.data[si + 3];
      if (a === 0) continue;
      const di = (y * CW + x) * 4;
      canvas.data[di] = headPng.data[si];
      canvas.data[di + 1] = headPng.data[si + 1];
      canvas.data[di + 2] = headPng.data[si + 2];
      canvas.data[di + 3] = a;
    }
  }
  return canvas;
}

/** Build the head images for one patient (in the current process). */
export function buildOnePatient(id) {
  mkdirSync(ART, { recursive: true });
  mkdirSync(SRC, { recursive: true });
  const patient = PATIENTS[id];
  if (!patient) throw new Error(`unknown patient ${id}`);
  const rigPath = join(ART, 'patient_rig.json');
  const rig = existsSync(rigPath) ? JSON.parse(readFileSync(rigPath, 'utf8')) : {};
  const pivot = (rig[id] && rig[id].pivots && rig[id].pivots.head) || [132, 96];
  const out = [];
  for (const exprKey of ['wait', 'blink', 'react', 'treat', 'relief', 'dead']) {
    const overlaySvgPath = exprKey === 'wait' ? join(SRC, `${id}_overlay.svg`) : null;
    const head = composeHead(patient, exprKey, overlaySvgPath);
    const canvas = pasteOnCanvas(head, pivot);
    const name = exprKey === 'wait' ? `patient_${id}_head` : `patient_${id}_face_${exprKey}`;
    const buf = PNG.sync.write(canvas);
    writeFileSync(join(ART, `${name}.png`), buf);
    out.push({ name, bytes: buf.length });
  }
  if (rig[id]) {
    rig[id].headEngine = 'rgs';
    rig[id].blink = patient.exprs.blink[0] !== patient.exprs.wait[0] || patient.exprs.blink[1] !== patient.exprs.wait[1];
  }
  writeFileSync(rigPath, JSON.stringify(rig, null, 1));
  return out;
}

export const RGS_PATIENT_IDS = Object.keys(PATIENTS);

/**
 * Build every patient head. Each patient runs in its own child process so
 * resvg's native memory is released between patients (the build box has 4 GB).
 */
export function buildRgsPatients() {
  const self = fileURLToPath(import.meta.url);
  const out = [];
  let total = 0;
  for (const id of RGS_PATIENT_IDS) {
    execFileSync(process.execPath, [self, '--patient', id], { stdio: ['ignore', 'ignore', 'inherit'] });
    for (const suffix of ['head', 'face_blink', 'face_react', 'face_treat', 'face_relief', 'face_dead']) {
      const p = join(ART, `patient_${id}_${suffix}.png`);
      out.push({ name: `patient_${id}_${suffix}`, bytes: existsSync(p) ? readFileSync(p).length : 0 });
      total += out[out.length - 1].bytes;
    }
  }
  console.log(`built ${out.length} RGS patient head images (${(total / 1048576).toFixed(2)} MB)`);
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('rgs_patients.mjs')) {
  const i = process.argv.indexOf('--patient');
  if (i >= 0) buildOnePatient(process.argv[i + 1]);
  else buildRgsPatients();
}

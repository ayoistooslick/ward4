/**
 * QA preview composer: assembles the authored PNG parts into review sheets
 * (full ward with patients and nurse, and a contact sheet of all patients).
 * This is a build-time review tool only; the game uses the same parts through
 * Godot scenes.
 *
 * Usage: node tools/art/preview.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const ART = join(ROOT, 'godot', 'assets', 'art');
const QA = join(ROOT, 'qa');
mkdirSync(QA, { recursive: true });

const cache = new Map();
function dataUri(name) {
  if (!cache.has(name)) {
    const png = readFileSync(join(ART, `${name}.png`));
    cache.set(name, `data:image/png;base64,${png.toString('base64')}`);
  }
  return cache.get(name);
}
const nurseMeta = JSON.parse(readFileSync(join(ART, 'nurse_rig.json'), 'utf8'));
const patientMeta = JSON.parse(readFileSync(join(ART, 'patient_rig.json'), 'utf8'));

function img(name, x, y, scale = 0.5, extra = '') {
  const w = 840 * scale;
  const h = 464 * scale;
  return `<image x="${x}" y="${y}" width="${w}" height="${h}" href="${dataUri(name)}" ${extra}/>`;
}
function freeImg(name, x, y, w, h, extra = '') {
  return `<image x="${x}" y="${y}" width="${w}" height="${h}" href="${dataUri(name)}" ${extra}/>`;
}

/** Place a rig part by its pivot (art px = 2x logical) at a logical position. */
function part(name, ox, oy, rot = 0, extra = '') {
  const m = nurseMeta[name];
  return `<g transform="translate(${ox} ${oy}) rotate(${rot})"><image x="${-m.pivot[0]}" y="${-m.pivot[1]}" width="${m.w}" height="${m.h}" href="${dataUri('nurse_' + name)}" ${extra}/></g>`;
}

function patientLayers(id, bx, by, faceKind = 'wait', opts = {}) {
  const m = patientMeta[id];
  const P = m.pivots;
  let s = `<g transform="translate(${bx} ${by})">`;
  s += freeImg(`patient_${id}_body`, 0, 0, 420, 232);
  if (m.hasArmB) s += `<g transform="translate(${P.armB[0]} ${P.armB[1]}) rotate(${opts.armBrot || 0})"><image x="${-P.armB[0]}" y="${-P.armB[1]}" width="420" height="232" href="${dataUri(`patient_${id}_arm_b`)}"/></g>`;
  s += `<g transform="translate(${P.armA[0]} ${P.armA[1]}) rotate(${opts.armArot || 0})"><image x="${-P.armA[0]}" y="${-P.armA[1]}" width="420" height="232" href="${dataUri(`patient_${id}_arm_a`)}"/></g>`;
  if (m.hasProp) s += `<g transform="translate(${P.prop[0]} ${P.prop[1]}) rotate(${opts.proprot || 0})"><image x="${-P.prop[0]}" y="${-P.prop[1]}" width="420" height="232" href="${dataUri(`patient_${id}_prop`)}"/></g>`;
  s += `<g transform="translate(${P.head[0]} ${P.head[1]}) rotate(${opts.headrot || 0})"><image x="${-P.head[0]}" y="${-P.head[1]}" width="420" height="232" href="${dataUri(`patient_${id}_head`)}"/></g>`;
  s += freeImg(`patient_${id}_face_${faceKind}`, 0, 0, 420, 232);
  s += `</g>`;
  return s;
}

function nurseAt(x, y) {
  // Rest pose: all bones at zero rotation, with the idle arm offsets roughly applied.
  let s = `<g transform="translate(${x} ${y}) scale(0.72)">`;
  // legs
  s += `<g transform="translate(-11 -94)">${part('leg_upper', 0, 0)}</g>`;
  s += `<g transform="translate(-11 -52)">${part('leg_lower', 0, 0)}</g>`;
  s += `<g transform="translate(-11 -14)">${part('shoe_front', 0, 0)}</g>`;
  s += `<g transform="translate(11 -94)">${part('leg_upper', 0, 0)}</g>`;
  s += `<g transform="translate(11 -52)">${part('leg_lower', 0, 0)}</g>`;
  s += `<g transform="translate(11 -14)">${part('shoe_front', 0, 0)}</g>`;
  // skirt + torso
  s += `<g transform="translate(0 -98)">${part('skirt', 0, 0)}</g>`;
  s += `<g transform="translate(0 -98)">${part('torso_front', 0, 0)}</g>`;
  // arms: left holds clipboard, right hand on hip
  s += `<g transform="translate(-27 -144) rotate(12)"><g transform="translate(0 42) rotate(-38)">${part('arm_fore', 0, 0)}<g transform="translate(0 28)">${part('hand', 0, 0)}<g transform="translate(-2 6) rotate(-8)">${part('clipboard', 0, 0)}</g></g></g>${part('arm_upper', 0, 0)}</g>`;
  s += `<g transform="translate(27 -144) rotate(-34)"><g transform="translate(0 42) rotate(96)">${part('arm_fore', 0, 0)}<g transform="translate(0 28)">${part('hand', 0, 0)}</g></g>${part('arm_upper', 0, 0)}</g>`;
  // head
  s += `<g transform="translate(0 -154)">${part('head_front', 0, 0)}${part('face_open', 0, 0)}</g>`;
  s += `</g>`;
  return s;
}

function render(svg, out, scale = 1) {
  const r = new Resvg(svg, { fitTo: { mode: 'zoom', value: scale }, font: { loadSystemFonts: false } });
  writeFileSync(out, r.render().asPng());
}

// ── 1. Full ward preview (shift 1 cast) ────────────────────────────────────
{
  const defs = '';
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">`;
  s += freeImg('ward_bg', 0, 0, 1280, 720);
  const beds = { A: [38, 136], B: [38, 437], C: [532, 134], D: [532, 439] };
  const cast = { A: 'paul', B: 'ivan', C: 'sophie', D: 'derek' };
  for (const b of ['A', 'B', 'C', 'D']) {
    const [bx, by] = beds[b];
    s += freeImg('bed_back', bx, by, 420, 232);
    s += patientLayers(cast[b], bx, by, 'wait');
    s += freeImg('bed_front', bx, by, 420, 232);
  }
  s += nurseAt(1000, 215);
  s += freeImg('ward_curtains', 0, 0, 1280, 720);
  s += freeImg('ward_light', 0, 0, 1280, 720, 'style="mix-blend-mode:screen"');
  s += `</svg>`;
  render(s, join(QA, 'preview_ward.png'), 1);
}

// ── 2. All patients contact sheet ──────────────────────────────────────────
{
  const ids = Object.keys(patientMeta);
  const cols = 3;
  const rows = Math.ceil(ids.length / cols);
  const cw = 420, ch = 232;
  const pad = 14;
  const W = cols * (cw + pad) + pad;
  const H = rows * (ch + pad) + pad;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  s += `<rect width="${W}" height="${H}" fill="#f6efe2"/>`;
  ids.forEach((id, i) => {
    const cx = pad + (i % cols) * (cw + pad);
    const cy = pad + Math.floor(i / cols) * (ch + pad);
    s += `<g transform="translate(${cx} ${cy})">`;
    s += freeImg('bed_back', 0, 0, cw, ch);
    s += patientLayers(id, 0, 0, 'wait');
    s += freeImg('bed_front', 0, 0, cw, ch);
    s += `</g>`;
  });
  s += `</svg>`;
  render(s, join(QA, 'preview_patients.png'), 1);
}

// ── 3. Face expression sheet (relief + dead + treat) for all patients ─────
{
  const ids = Object.keys(patientMeta);
  const kinds = ['treat', 'relief', 'dead'];
  const cw = 240, ch = 132;
  const pad = 10;
  const W = ids.length * 0 + pad + 3 * (cw + pad) + 46;
  const H = pad + ids.length * (ch + pad);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  s += `<rect width="${W}" height="${H}" fill="#f6efe2"/>`;
  ids.forEach((id, r) => {
    kinds.forEach((k, c) => {
      const cx = pad + c * (cw + pad);
      const cy = pad + r * (ch + pad);
      // zoom into the head area: patient head pivot
      const P = patientMeta[id].pivots.head;
      const z = 1.45;
      s += `<svg x="${cx}" y="${cy}" width="${cw}" height="${ch}" viewBox="${P[0] - 78} ${P[1] - 82} ${156} ${156}">`;
      s += freeImg(`patient_${id}_body`, 0, 0, 420, 232);
      s += freeImg(`patient_${id}_head`, 0, 0, 420, 232);
      s += freeImg(`patient_${id}_face_${k}`, 0, 0, 420, 232);
      s += `</svg>`;
    });
  });
  s += `</svg>`;
  render(s, join(QA, 'preview_faces.png'), 1);
}

// ── 4. Nurse pose sheet ────────────────────────────────────────────────────
{
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360" viewBox="0 0 1280 360">`;
  s += `<rect width="1280" height="360" fill="#f6efe2"/>`;
  const pos = [[160, 320, 1.3], [440, 320, 1.3], [720, 320, 1.3], [1000, 320, 1.3]];
  // view 1: front idle
  s += nurseAtScaled(pos[0][0], pos[0][1], pos[0][2]);
  // view 2: front idle with happy face
  s += nurseAtScaled(pos[1][0], pos[1][1], pos[1][2], { face: 'face_happy' });
  // view 3: side view rest
  s += nurseAtScaled(pos[2][0], pos[2][1], pos[2][2], { view: 'side' });
  // view 4: back view
  s += nurseAtScaled(pos[3][0], pos[3][1], pos[3][2], { view: 'back' });
  s += `</svg>`;
  render(s, join(QA, 'preview_nurse.png'), 1);
}

function nurseAtScaled(x, y, sc, opts = {}) {
  const view = opts.view || 'front';
  const face = opts.face || (view === 'side' ? 'face_side_open' : 'face_open');
  let s = `<g transform="translate(${x} ${y}) scale(${sc * 0.72})">`;
  const shoe = view === 'side' ? 'shoe_side' : 'shoe_front';
  // back leg first for side view
  if (view === 'side') {
    s += `<g transform="translate(6 -94)">${part('leg_upper', 0, 0)}</g>`;
    s += `<g transform="translate(6 -52)">${part('leg_lower', 0, 0)}</g>`;
    s += `<g transform="translate(6 -14)">${part(shoe, 0, 0, 0, 'style="filter:brightness(0.86)"')}</g>`;
  }
  s += `<g transform="translate(-11 -94)">${part('leg_upper', 0, 0)}</g>`;
  s += `<g transform="translate(-11 -52)">${part('leg_lower', 0, 0)}</g>`;
  s += `<g transform="translate(-11 -14)">${part(shoe, 0, 0)}</g>`;
  if (view !== 'side') {
    s += `<g transform="translate(11 -94)">${part('leg_upper', 0, 0)}</g>`;
    s += `<g transform="translate(11 -52)">${part('leg_lower', 0, 0)}</g>`;
    s += `<g transform="translate(11 -14)">${part(shoe, 0, 0)}</g>`;
  }
  s += part('skirt', 0, -98);
  s += part(view === 'front' ? 'torso_front' : view === 'side' ? 'torso_side' : 'torso_back', 0, -98);
  if (view !== 'back') {
    s += `<g transform="translate(-27 -144) rotate(12)"><g transform="translate(0 42) rotate(-38)">${part('arm_fore', 0, 0)}<g transform="translate(0 28)">${part('hand', 0, 0)}<g transform="translate(-2 6) rotate(-8)">${part('clipboard', 0, 0)}</g></g></g>${part('arm_upper', 0, 0)}</g>`;
    s += `<g transform="translate(27 -144) rotate(-34)"><g transform="translate(0 42) rotate(96)">${part('arm_fore', 0, 0)}<g transform="translate(0 28)">${part('hand', 0, 0)}</g></g>${part('arm_upper', 0, 0)}</g>`;
  } else {
    s += `<g transform="translate(-27 -144) rotate(10)">${part('arm_upper', 0, 0)}<g transform="translate(0 42) rotate(-14)">${part('arm_fore', 0, 0)}<g transform="translate(0 28)">${part('hand', 0, 0)}</g></g></g>`;
    s += `<g transform="translate(27 -144) rotate(-10)">${part('arm_upper', 0, 0)}<g transform="translate(0 42) rotate(14)">${part('arm_fore', 0, 0)}<g transform="translate(0 28)">${part('hand', 0, 0)}</g></g></g>`;
  }
  const head = view === 'front' ? 'head_front' : view === 'side' ? 'head_side' : 'head_back';
  s += `<g transform="translate(0 -154)">${part(head, 0, 0)}${view !== 'back' ? part(face, 0, 0) : ''}</g>`;
  s += `</g>`;
  return s;
}

console.log('previews written to qa/');

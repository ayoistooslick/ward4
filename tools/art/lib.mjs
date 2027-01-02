/**
 * Ward 4 — original vector illustration toolkit.
 *
 * Every piece of Ward 4 art is authored here as hand-built SVG shapes (no
 * generative image model, no third-party artwork) and rasterised with resvg.
 * Logical drawing units match the 1280x720 game world; PNGs are rendered at
 * ART_SCALE (2x) for crisp scaling on high-density screens.
 */
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const ART_SCALE = 2;

export const PAL = {
  ink: '#3b2f3f',
  inkSoft: '#5b4a5c',
  wall: '#efe6d4',
  wallShade: '#e2d6c0',
  wainscot: '#a9c9bd',
  wainscotShade: '#8fb3a8',
  trim: '#f7f0e2',
  floor: '#f1d9bd',
  floorAlt: '#e9cca9',
  floorShade: '#dbb991',
  mattress: '#8d6bb5',
  mattressLight: '#ae8bd4',
  mattressShade: '#6d4f93',
  mattressDeep: '#573d78',
  blanket: '#7d5aa6',
  blanketLight: '#9d7bc4',
  blanketShade: '#5e4384',
  pillow: '#fbf6ee',
  pillowShade: '#e2d9cb',
  frame: '#c4ced8',
  frameLight: '#e7edf2',
  frameShade: '#8d9aab',
  frameDeep: '#627082',
  gown: '#8ec5e6',
  gownShade: '#63a4cc',
  gownLight: '#b6dcf2',
  teal: '#6fa8a0',
  tealDeep: '#4c7f79',
  wood: '#d9a66f',
  woodShade: '#b27f4c',
  woodLight: '#efc690',
  screen: '#2e4650',
  white: '#ffffff',
  cream: '#fbf4e6',
  gold: '#f2c14e',
  coral: '#e8705f',
  green: '#5fa878',
  nurseHair: '#9a4f28',
  nurseHairLight: '#c4713c',
  nurseHairDark: '#6e3419',
  nurseSkin: '#f7c9ad',
  nurseSkinShade: '#e5a98d',
  nurseCoat: '#fbfaf6',
  nurseCoatShade: '#d9dce6',
  nurseMagenta: '#c8327c',
  nurseMagentaShade: '#9c2160',
  nurseSkirt: '#474654',
  nurseSkirtShade: '#353442',
  shoe: '#f2eee6',
  shoeShade: '#cfc9bd',
};

export function attrs(o = {}) {
  return Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');
}

export function svgDoc(w, h, body, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
}

/** Linear gradient helper. */
export function lin(id, x1, y1, x2, y2, stops) {
  const s = stops
    .map(([off, col, op]) => `<stop offset="${off}" stop-color="${col}"${op !== undefined ? ` stop-opacity="${op}"` : ''}/>`)
    .join('');
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${s}</linearGradient>`;
}

/** Radial gradient helper. */
export function rad(id, cx, cy, r, stops, fx, fy) {
  const s = stops
    .map(([off, col, op]) => `<stop offset="${off}" stop-color="${col}"${op !== undefined ? ` stop-opacity="${op}"` : ''}/>`)
    .join('');
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"${fx !== undefined ? ` fx="${fx}" fy="${fy}"` : ''}>${s}</radialGradient>`;
}

export function loadFonts() {
  // resvg has no text in our artwork; empty list is fine.
  return [];
}

export function renderPng(svg, outPath, scale = ART_SCALE) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'zoom', value: scale },
    background: undefined,
    font: { loadSystemFonts: false },
    shapeRendering: 2,
    imageRendering: 0,
  });
  const png = resvg.render().asPng();
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, png);
  return png.length;
}

export function writeSvg(svg, outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, svg);
}

/**
 * Render an art source (SVG string) to the Godot art folder and keep the SVG
 * under godot/art_src for inspection and reuse.
 */
export function emit(name, svg, { root, scale = ART_SCALE } = {}) {
  const pngPath = join(root, 'assets', 'art', `${name}.png`);
  const svgPath = join(root, 'art_src', `${name}.svg`);
  writeSvg(svg, svgPath);
  const bytes = renderPng(svg, pngPath, scale);
  return { name, pngPath, svgPath, bytes };
}

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

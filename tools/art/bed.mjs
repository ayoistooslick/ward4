/**
 * Ward 4 — illustrated hospital bed, authored as reusable components:
 * back layer (headboard, mattress, pillow, sheet), front layer (rail, legs,
 * footboard, castor wheels). Patient art renders between the two layers.
 * Local design space: 420 x 232 logical units, head on the left.
 */
import { PAL, attrs, lin, rad, svgDoc } from './lib.mjs';

export const BED_W = 420;
export const BED_H = 232;
const S = 2.4;

function rr(x, y, w, h, r, fill, stroke = PAL.ink, sw = S, extra = {}) {
  return `<rect ${attrs({ x, y, width: w, height: h, rx: r, fill, stroke, 'stroke-width': sw, ...extra })}/>`;
}
function el(cx, cy, rx, ry, fill, stroke = PAL.ink, sw = S, extra = {}) {
  return `<ellipse ${attrs({ cx, cy, rx, ry, fill, stroke, 'stroke-width': sw, ...extra })}/>`;
}
function pth(d, fill, stroke = PAL.ink, sw = S, extra = {}) {
  return `<path ${attrs({ d, fill, stroke, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra })}/>`;
}

const DEFS = [
  lin('bedMattress', 0, 54, 0, 176, [[0, '#b291d8'], [0.45, '#9370bb'], [1, '#74549a']]),
  lin('bedFrame', 0, 168, 0, 196, [[0, '#eef3f7'], [0.5, '#c8d2dc'], [1, '#93a1b1']]),
  lin('bedPost', 0, 36, 0, 172, [[0, '#e7edf3'], [0.6, '#bcc8d4'], [1, '#8b99aa']]),
  lin('bedPillow', 0, 34, 0, 108, [[0, '#ffffff'], [0.6, '#fbf6ee'], [1, '#e4dbcd']]),
  lin('bedFoot', 0, 40, 0, 176, [[0, '#eef3f7'], [0.55, '#c2ced9'], [1, '#8997a8']]),
];

export function bedBackSvg() {
  let s = '';
  // soft floor shadow
  s += el(210, 202, 198, 22, '#3a2a4a', 'none', 0, { opacity: 0.2 });
  // headboard (left) behind mattress
  s += rr(6, 34, 22, 142, 10, 'url(#bedPost)', PAL.ink, S);
  s += rr(11, 42, 12, 60, 5, '#d4dde6', PAL.inkSoft, 1.6, { opacity: 0.75 });
  s += rr(11, 108, 12, 60, 5, '#d4dde6', PAL.inkSoft, 1.6, { opacity: 0.75 });
  // back rail (far side of the bed frame)
  s += rr(20, 41, 384, 16, 7, '#b9c5d1', PAL.ink, S);
  // mattress side / base skirt
  s += rr(18, 62, 382, 114, 24, '#6b4e8f', PAL.ink, S);
  // mattress top surface
  s += rr(18, 52, 382, 106, 26, 'url(#bedMattress)', PAL.ink, S);
  // mattress highlight along the top edge
  s += pth('M 44 62 H 374', 'none', '#c7a9e8', 5, { opacity: 0.55 });
  // tufted seams
  for (const x of [150, 216, 282, 348]) {
    s += pth(`M ${x} 58 Q ${x + 5} 104 ${x} 152`, 'none', '#6a4b90', 2.4, { opacity: 0.55 });
  }
  for (const x of [126, 192, 258, 324]) {
    s += pth(`M ${x} 60 Q ${x + 4} 104 ${x} 150`, 'none', '#c4a6e4', 2, { opacity: 0.35 });
  }
  // pillowy dimples
  for (const [x, y] of [[130, 84], [196, 92], [262, 88], [328, 96], [164, 124], [230, 128], [296, 124], [360, 130]]) {
    s += el(x, y, 3.2, 2.2, '#5f4284', 'none', 0, { opacity: 0.35 });
  }
  // pillow
  s += `<g transform="rotate(-5 92 72)">`;
  s += rr(30, 34, 124, 72, 26, 'url(#bedPillow)', PAL.ink, S);
  s += pth('M 46 52 Q 92 42 138 52', 'none', '#e8dfd1', 2.6, { opacity: 0.9 });
  s += pth('M 60 96 Q 96 88 132 96', 'none', '#d9cfbf', 2.2, { opacity: 0.8 });
  s += `</g>`;
  return svgDoc(BED_W, BED_H, s, DEFS.join(''));
}

export function bedFrontSvg() {
  let s = '';
  // footboard (right)
  s += rr(392, 34, 22, 146, 10, 'url(#bedFoot)', PAL.ink, S);
  s += rr(397, 44, 12, 58, 5, '#d4dde6', PAL.inkSoft, 1.6, { opacity: 0.8 });
  s += rr(397, 110, 12, 58, 5, '#d4dde6', PAL.inkSoft, 1.6, { opacity: 0.8 });

  // legs
  s += rr(40, 186, 16, 32, 5, '#aebbc8', PAL.ink, S);
  s += rr(364, 186, 16, 32, 5, '#aebbc8', PAL.ink, S);
  // castor wheels
  for (const cx of [48, 372]) {
    s += rr(cx - 6, 208, 12, 9, 3, '#9aa7b4', PAL.ink, 2);
    s += el(cx, 221, 12, 12, '#4a4652', PAL.ink, S);
    s += el(cx, 221, 5.5, 5.5, '#c3ccd6', PAL.ink, 1.8);
  }
  // front rail
  s += rr(8, 168, 404, 22, 11, 'url(#bedFrame)', PAL.ink, S);
  s += pth('M 28 174 H 392', 'none', '#ffffff', 3, { opacity: 0.7 });
  s += rr(20, 178, 120, 7, 3.5, '#aebbc8', PAL.inkSoft, 1.4, { opacity: 0.8 });
  s += rr(280, 178, 120, 7, 3.5, '#aebbc8', PAL.inkSoft, 1.4, { opacity: 0.8 });
  // little safety rail detail on the front
  s += rr(152, 164, 116, 16, 8, '#dfe7ee', PAL.ink, 2.2);
  s += pth('M 170 172 H 250', 'none', '#9aa7b4', 2.4);
  return svgDoc(BED_W, BED_H, s, DEFS.join(''));
}

export function buildBeds(root, emit) {
  return [
    emit('bed_back', bedBackSvg()),
    emit('bed_front', bedFrontSvg()),
  ];
}

#!/usr/bin/env node
/** Writes one generation prompt per character (and the ward) to tools/gen/prompts/. */
import fs from 'node:fs';
import { PATIENTS } from '../../src/game/data/cast.ts';

const out = 'tools/gen/prompts';
fs.mkdirSync(out, { recursive: true });
const style =
  '2D cartoon comic-style game illustration, hand-drawn digital art for a casual medical drama game, clean bold dark ink outlines, flat cel shading with soft gradients and glossy highlights, appealing stylized semi-realistic proportions, expressive face, detailed hair.';
const tail =
  'The bed has a padded purple mattress and a pale grey frame. Horizontal side view, the entire bed and patient fully visible with space around, single subject centered on a completely flat solid pure magenta background (#FF00FF), no ground shadow, no text, no logo, no watermark, no frame, no other people.';
for (const p of PATIENTS) {
  const art = p.art.charAt(0).toUpperCase() + p.art.slice(1);
  fs.writeFileSync(`${out}/${p.id}.txt`, `${style} ${art}. ${tail}\n`);
}
fs.writeFileSync(
  `${out}/room.txt`,
  `2D cartoon casual game background illustration of an empty hospital ward interior, elevated oblique top-down camera view, large open pale tiled floor in the centre, back wall with a large window and blinds, pale blue-grey walls, blue-grey medical equipment, patient monitors on stands, IV poles, medicine cabinet, supply shelves, a hospital door, a reception counter on the right side, a potted plant, wall clock and posters, soft warm lighting, hand-drawn digital painting, crisp clean dark outlines, soft cel shading, glossy highlights, rich detailed environment, no people, no beds, no text, no logo, no watermark, no frame, 16:9 wide composition.\n`,
);
fs.writeFileSync(
  `${out}/nurse.txt`,
  `2D cartoon comic-style game illustration, hand-drawn digital art for a casual medical drama game, clean bold dark ink outlines, flat cel shading with soft gradients and glossy highlights, appealing stylized semi-realistic proportions, expressive face, detailed hair. Full body standing portrait of a young female nurse in her late twenties, friendly confident smile, large blue eyes, short rounded auburn chestnut bob haircut with side-swept bangs, white knee-length lab coat over a magenta scrub top, charcoal knee-length skirt, pale flat shoes, holding a clipboard with both hands, standing upright facing the viewer with a slight three-quarter turn, arms relaxed. Single character, centered, full figure from head to shoes with space around on a completely flat solid pure magenta background (#FF00FF), no ground shadow, no text, no logo, no watermark, no frame, no other people.\n`,
);
console.log('prompts written:', fs.readdirSync(out).join(', '));

/**
 * Ward 4 — build every original illustration into godot/assets/art.
 *
 * Usage: node tools/art/build_art.mjs [ward|beds|nurse|patients|ui|all]
 */
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emit as rawEmit } from './lib.mjs';
import { buildWard } from './ward.mjs';
import { buildBeds } from './bed.mjs';
import { buildNurse } from './nurse.mjs';
import { buildPatients, PATIENT_ART_IDS } from './patients.mjs';
import { buildRgsPatients } from './rgs_patients.mjs';
import { buildUi } from './ui.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', 'godot');
const ART = join(ROOT, 'assets', 'art');
mkdirSync(ART, { recursive: true });

const emit = (name, svg) => rawEmit(name, svg, { root: ROOT });

const which = process.argv[2] || 'all';
const t0 = Date.now();
let results = [];

if (which === 'ward' || which === 'all') results.push(...buildWard(ROOT, emit));
if (which === 'beds' || which === 'all') results.push(...buildBeds(ROOT, emit));
if (which === 'nurse' || which === 'all') {
  const { out, meta } = buildNurse(ROOT, emit);
  results.push(...out);
  writeFileSync(join(ART, 'nurse_rig.json'), JSON.stringify(meta, null, 1));
}
if (which === 'patients' || which === 'all') {
  const { out, meta } = buildPatients(ROOT, emit);
  results.push(...out);
  writeFileSync(join(ART, 'patient_rig.json'), JSON.stringify(meta, null, 1));
  // Replace the patient heads with the RGS_Dev vector-character builds
  // (recoloured pack parts + hand-authored overlays); see rgs_patients.mjs.
  results.push(...buildRgsPatients(ROOT));
}
if (which === 'rgs') {
  results.push(...buildRgsPatients(ROOT));
}
if (which === 'ui' || which === 'all') results.push(...buildUi(ROOT, emit));

const total = results.reduce((a, r) => a + r.bytes, 0);
console.log(`built ${results.length} art files (${(total / 1048576).toFixed(2)} MB) in ${Date.now() - t0} ms`);

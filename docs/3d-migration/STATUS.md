# Ward 4 3D migration — execution state

**Branch:** `ward4-3d-overhaul`  
**Base:** `main` at `749ce9689f2f37e74192a574a98eb9d299d60a21`  
**Status:** Planning/specification committed. Implementation has not started.  
**Last updated:** 2027-01-02

## Confirmed repository baseline
- Repository: `ayoistooslick/ward4`.
- Default branch: `main`.
- Godot project: `godot/`, Godot 4.3, GL Compatibility.
- Existing game is a 2D presentation with an established Godot simulation and a legacy Phaser implementation.
- Main scene: `godot/scenes/Main.tscn`.
- Main controller: `godot/scripts/game/main.gd`.
- Ward presentation: `godot/scripts/game/ward.gd`.
- Bed presentation: `godot/scripts/game/bed_slot.gd`.
- Nurse presentation: `godot/scripts/game/nurse_rig.gd`.
- Patient presentation: `godot/scripts/game/patient_rig.gd`.
- Simulation: `godot/scripts/sim/sim_engine.gd`.
- Cast and layout data: `godot/scripts/data/cast_data.gd`.
- Existing save/sound autoloads: `Save`, `Sound`.
- Existing game has three shifts, four patients per shift, twelve patients total, one room, four beds, a 59-second clock, 8-second treatment, and critical treatment-start deadlines at 10 and 25 seconds.
- Existing 2D character art and scene rigging must remain available as fallback until the 3D path is accepted.

## Current migration decision
Use a parallel 3D presentation migration. Preserve the deterministic simulation and cast. Introduce a 3D presentation adapter instead of replacing the existing Node2D presentation blindly. Keep Godot 4.3 Compatibility/WebGL 2 as the initial browser target.

## Required visual/game direction
- One hospital room, reused for all shifts.
- Exactly four patient beds, two at each end.
- One nurse starts in the middle.
- Third-person follow camera.
- Fully modelled nurse and twelve distinct patient characters.
- Nurse walks to selected bed; original treatment interaction plays at bedside.
- Patient nameplates above characters; additional information only where existing game rules permit.
- Detailed, cohesive anime-inspired 3D art and hospital environment, using TLON as a quality reference only, never copying its assets or protected expression.
- Adult nurse retains the original auburn bob, blue eyes, white coat, magenta top, dark skirt, pale shoes and clipboard, with a fuller but proportionate professional silhouette.
- Patients remain age-appropriate; Noah is 16.
- Body physics means collision-aware movement, skeletal deformation, controlled secondary motion and convincing bedside posing, not uncontrolled ragdolls.

## Work completed
- [x] Inspected repository metadata, default branch and current main commit.
- [x] Inspected README, SCOPE, Godot project configuration, main controller, simulation and cast data.
- [x] Created this branch from main.
- [x] Added permanent agent instructions, migration specification, execution state and the Freebuff execution prompt.
- [x] Built parallel 3D presentation layer:
  - `godot/scripts/game/ward_3d.gd` (Ward3D) mirroring the 2D Ward public interface.
  - `godot/scripts/game/bed_slot_3d.gd` (BedSlot3D) mirroring BedSlot.
  - `godot/scripts/game/nurse_rig_3d.gd` (NurseRig3D) with procedural walk/idle/treat animation.
  - `godot/scripts/game/patient_rig_3d.gd` (PatientRig3D) lying patients with breathing.
  - `godot/scenes/ward/Ward3D.tscn`.
- [x] Switched `godot/scripts/game/main.gd` to load Ward3D (2D Ward.tscn retained as fallback).
- [x] Verified Godot 4.3 headless import, full test suite (1990 passed, 0 failed), headless scene run (no errors), and Web export succeeded.
- [ ] Visual/browser verification limited by sandbox (no display, browser blocks localhost).

## Next implementation sequence
1. Re-read all four project instruction/specification files and inspect the full existing controller, scene tree, save codec, UI flow, simulation event payloads, export presets and tests.
2. Establish a baseline: import project, run existing headless tests, export the current Web build and capture browser screenshots. Record actual results.
3. Design the 3D presentation adapter contract against the real controller and simulation APIs. Add tests for event/state mapping before swapping scenes.
4. Build a fully navigable 3D hospital greybox with correct bed positions, central nurse spawn, collision and third-person camera. Keep greybox explicitly temporary.
5. Integrate the nurse model and animation pipeline. Verify the character looks polished before producing all patients.
6. Produce/import all twelve patient models, patient-specific poses, idle/reaction animations and bed-supported placement.
7. Connect selection, walking, treatment, deadlines, nameplates and patient states to the existing simulation.
8. Port all UI, accessibility, audio, pause, save/restore and result flows.
9. Replace every temporary greybox/placeholder asset with final-quality art. Add credits and licence evidence.
10. Export and test in actual browsers at desktop and mobile landscape sizes. Run regression tests and document measured performance.
11. Only after full acceptance, consider switching the default presentation. Do not merge into main unless explicitly authorised.

## Verification log
- Godot 4.3 headless import: success.
- Tests: `godot --headless --path godot --script res://tests/run_tests.gd` → `WARD 4 TESTS: 1990 passed, 0 failed`.
- Headless scene run: `godot --headless --path godot res://scenes/Main.tscn` → no errors.
- Web export: `godot --headless --path godot --export-release "Web" build/web/index.html` → success (index.html, index.js, index.wasm, index.pck produced).
- Browser visual verification: not executed in sandbox (browser blocks localhost; preview hostname requires sign-in). Recommend user verify on deployed build.

## Open risks
- Existing controller and ward scene use Node/Node2D assumptions; 3D integration needs an explicit adapter/refactor.
- Web export is Compatibility/WebGL 2. GDExtensions need WebAssembly builds; native-only VRM spring-bone binaries cannot be assumed to work.
- High-quality original character models and animation are the largest art-production workload.
- Browser performance and asset size must be measured on representative hardware.
- Third-party art licences must be checked individually, including model/texture/demo assets.

## Update protocol
After each completed vertical slice, update:
- work completed;
- exact files changed;
- tests and commands run;
- browser verification and screenshots;
- performance observations;
- unresolved defects;
- next concrete implementation task.

Never mark a task complete based only on code generation or a successful editor import.

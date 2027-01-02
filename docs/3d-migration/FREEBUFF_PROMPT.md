# FREEBUFF MASTER EXECUTION PROMPT — WARD 4 3D OVERHAUL

You are the implementation agent for Ward 4. This is a BUILD-AND-FINISH assignment, not an investigation-only task.

## 0. Mandatory branch and repository
- Repository: https://github.com/ayoistooslick/ward4
- Working branch: `ward4-3d-overhaul`
- Base branch: `main`
- You MUST checkout/pull `ward4-3d-overhaul` before doing any work.
- Verify `git branch --show-current` returns exactly `ward4-3d-overhaul`.
- Never push this work to `main`. Do not merge the branch.
- Commit all work to `ward4-3d-overhaul` in coherent commits and push the branch.
- Do not create another branch unless the user explicitly authorises it.
- Do not overwrite or delete existing work. Inspect git status first and preserve unrelated changes.

## 1. Read the project instructions before coding
Read these files completely:
1. `AGENTS.md`
2. `SCOPE.md`
3. `README.md`
4. `docs/3d-migration/SPEC.md`
5. `docs/3d-migration/STATUS.md`

Treat `AGENTS.md` as permanent repository instructions and `SPEC.md` as the acceptance contract. If the current code contradicts a written assumption, inspect the actual code and update the documentation with evidence. Do not silently invent APIs.

## 2. Mission
Rebuild Ward 4's presentation into a polished, fully 3D, anime-inspired third-person browser game with a high visual finish comparable in ambition and polish to Legend of Neverland, while preserving the original Ward 4 storyline and gameplay exactly.

This is not an MMORPG. Do not create a new story, new cast, new room, extra beds, new game mechanics, combat, open-world systems, scores, stars or urgency meters.

The game remains:
- one hospital room;
- four patients, two beds at each end;
- one nurse who starts in the middle;
- three shifts, four original patients per shift, twelve patients total;
- player-controlled third-person nurse movement to each selected bed;
- original bedside treatment interaction;
- patient names above characters and permitted extra information;
- original rules, deadlines, treatment duration, simulation, save system, sound, UI flow, ending and accessibility.

The nurse is an adult woman. Preserve her original identity and professional clothing: auburn/chestnut short bob, blue eyes, white knee-length lab coat, magenta collared top, dark charcoal skirt, pale shoes and clipboard. The requested silhouette is fuller and proportionate while remaining professional and non-sexualised. All patients must remain age-appropriate, including 16-year-old Noah.

Use Legend of Neverland only as a visual quality reference. Never copy its characters, assets, models, textures, animations, maps, UI or proprietary material.

## 3. First establish the real baseline
Do not start by replacing files.
- Inspect full repository tree, branch, git status and recent history.
- Inspect current Godot project settings, export presets, Main scene, UI scenes, Ward/BedSlot/Nurse/PatientRig scenes, main controller, simulation, cast data, save codec, autoloads, tests and art pipeline.
- Map every simulation event and its payload to the current presentation handlers.
- Run the existing tests and record the actual count/results.
- Import and export the current Godot web build. Run it in a real browser and record console errors, viewport behaviour and screenshots.
- Update `docs/3d-migration/STATUS.md` with measured baseline evidence.
Do not repeat research already completed in repository docs unless a specific unresolved technical question requires it.

## 4. Use the selected architecture
Implement a parallel 3D presentation migration. Preserve the simulation as the sole authority for game state and outcomes.

Do not replace the current Node2D scene with a Node3D by assumption. Build a clear presentation adapter between the existing controller/simulation and new 3D presentation nodes. Keep the current 2D path and legacy Phaser build available as fallback until the 3D browser build passes acceptance.

Target the existing Godot 4.3 Compatibility renderer and WebGL 2 browser export first. Do not upgrade Godot unless you prove the upgrade is necessary, test all compatibility risks, and document the evidence.

Use native web-compatible Godot features. Prefer glTF 2.0 assets. VRM/MToon can be investigated for import-time asset production, but do not depend on a native-only GDExtension at runtime. If VRM spring bones are not WebAssembly-compatible, implement bounded GDScript secondary motion and a native spatial shader.

Use:
- CharacterBody3D or equivalent for nurse movement and collisions;
- AnimationTree/AnimationPlayer for animation blending and authored actions;
- navigation mesh or a small deterministic path graph for the four bedside destinations;
- skeletal skinning and controlled secondary motion;
- bed-aligned patient poses and intentional treatment animation;
- world-space nameplates with camera-facing behaviour;
- a native Godot material/shader pipeline suitable for Compatibility/WebGL 2.

No uncontrolled ragdolls. No generic capsule people or final placeholder meshes.

## 5. Build the full experience, not a demo
Implement all the following as one coherent game:
A. A complete hospital room with four beds, two at each end, a clear central aisle, cabinets, bedside tables, monitors, IV stands, curtains/screens, windows/wall fixtures and coherent lighting/materials.
B. A fully modelled adult nurse with a consistent identity, professional outfit, rig, grounded walk cycle, turn/stop/idle, bedside treatment and smooth transitions.
C. Twelve distinct fully modelled patient characters with individual appearance, bed-supported poses, patient-specific idle/condition movement, treatment reaction and non-graphic dead/treatment states.
D. Third-person follow camera that keeps the nurse visible, avoids wall/furniture clipping and supports reaching every bed. Keep all beds discoverable. Mouse/touch camera controls must not make bed selection difficult.
E. Collision-aware nurse movement with no foot skating or furniture penetration.
F. Bedside interactions that begin exactly when the simulation reports arrival and play the existing eight-second treatment action. Do not create a separate timer that can disagree with SimEngine.
G. Patient nameplates above all patients, plus age and the existing surface statement only in the appropriate pre-shift UI. Never expose diagnosis, hidden truth, deadline or priority.
H. All existing title, pre-shift, active HUD, pause, sound/accessibility, result, continue, retry, ending and restore flows.
I. Desktop mouse, touch and keyboard controls, landscape-only behaviour and portrait lock.
J. Browser-safe rendering, performance controls and a complete web export.

## 6. Art-production standard
The final result must not look like a basic Godot prototype.
- Create an art bible first: character proportions, face style, eye rendering, hair construction, skin shading, cloth materials, outline strategy, lighting direction, palette, room material language and detail density.
- Produce a nurse visual benchmark first. Inspect the actual rendered model from front, side, back and bedside poses. Fix face, hair, silhouette, topology, material, rigging and deformation before mass-producing the patients.
- Produce distinct patient models, not one mesh with twelve colour swaps. Use individual facial features, hair, body proportions, clothing/props and posture appropriate to each character.
- Create original assets where necessary. Free/open-source tools are preferred; do not purchase assets or depend on paid services.
- Check licences for every third-party model, texture, animation, font, shader and demo asset. A repository code licence does not automatically license its bundled artwork.
- Record asset provenance, licence, attribution and modifications in the project's credits.
- No ripped TLON assets or lookalike copies of its specific characters. Target quality and visual language, not protected expression.

Temporary greyboxing is allowed only to validate scale, camera, collision and navigation. Label it temporary in STATUS and replace it before completion. Do not stop with a greybox, one character, static render, placeholder animations or incomplete patient cast.

## 7. Body physics and animation
Implement believable, bounded systems:
- Character collision and floor grounding for the nurse.
- Skeletal skinning and correct joint deformation.
- Smooth animation blending, foot planting and movement facing.
- Controlled hair/coat secondary motion.
- Patients supported by bed surfaces with restrained breathing and condition-specific animation.
- Nurse bedside alignment and hand/arm pose that avoids mesh penetration.
- Stable pause/resume and deterministic behaviour at variable frame rates.

Do not make routine treatment depend on full ragdoll physics. Keep medical actions non-instructional and visually restrained.

## 8. Preserve exact gameplay
Treat `SimEngine` and `CastData` as authoritative. Preserve:
- 59-second shift clock;
- 8-second treatment duration;
- treatment-start deadlines at 10.0 and 25.0 seconds;
- other two patients do not die during the shift;
- walking consumes time;
- no cancelling/queueing while walking or treating;
- dead beds lock, but a death does not immediately end the shift;
- clear/loss rules, exact alert text, Continue, Retry, three-shift win;
- deterministic patient-to-bed assignments and save/restore.
Never reveal internal `truth` or `limit` data in UI, tooltips, labels or accessibility descriptions.

If 3D path lengths differ, tune the presentation/navigation mapping and prove the intended balance with tests. Do not silently alter the simulation constants to compensate.

## 9. Browser performance and verification
The target is WebGL 2 Compatibility. Use restrained lighting, baked/static lighting where appropriate, limited shadow casters, sensible mesh/texture budgets, LOD, visibility culling and instancing. Avoid expensive global illumination and unsupported desktop-only effects.

Verify:
- Godot import and headless test suite;
- actual Web export;
- Chromium desktop landscape;
- mobile landscape viewport;
- no console errors;
- nurse can reach all four beds;
- collision and camera work;
- treatment and simulation events stay synchronised;
- all patient names and permitted info are legible;
- pause, resume, restore, retry, continue, audio and accessibility;
- all original regression tests plus new 3D integration tests.

Capture screenshots or recordings of the actual browser build. A successful compile is not proof of visual quality. Inspect the results and iterate. If the result looks generic, cheap, unfinished or visually inconsistent, reject it and improve it before proceeding.

## 10. Work discipline for Beam 1.0
You are a smaller model. Do not attempt to hold the entire project in working memory or produce one enormous unverified code dump.

Use this execution protocol:
1. Convert the specification into a concrete task checklist in STATUS.md.
2. Inspect the exact files involved before each change.
3. Make one coherent vertical slice at a time.
4. After each slice, run the narrowest relevant tests and inspect the output.
5. If a test fails, read the actual failure and fix the root cause. Do not suppress tests or weaken assertions to make them pass.
6. Keep a short "current state / next action / known risks" note in STATUS.md after every major slice.
7. Before editing a file, understand its callers and public contract. Search for references and update all affected call sites.
8. Do not invent method names, node paths, asset paths, plugin APIs or Godot properties. Verify them in the installed engine/docs or existing code.
9. Do not claim a build, export, browser test, screenshot, animation, physics behaviour or visual result is verified unless you actually executed/observed it.
10. If a tool or asset is unavailable, find a free compatible alternative and continue. Do not stop at "could not install Blender" if procedural scripts, downloadable source assets or a different workflow can accomplish the task.
11. Do not ask the user to choose technical details that are within your remit. Make the strongest justified choice, record the reason, and proceed.
12. Do not stop after research, architecture notes, a plan, a scaffold, a greybox or a single proof of concept. Continue to a complete, tested result within the repository's available environment. If genuine environment limits prevent completion, finish all possible work, document exact blockers and leave a runnable build rather than pretending completion.
13. Reject weak results. Inspect screenshots and actual gameplay. If it is not good enough, improve it and inspect again.
14. Commit and push coherent completed slices to `ward4-3d-overhaul`. Never touch `main`.

## 11. Completion report
At the end, provide:
- summary of what was actually built;
- exact commit hashes on `ward4-3d-overhaul`;
- files and asset systems added/changed;
- tests and exact outputs;
- browser/device/viewport verification;
- screenshots or playable preview links;
- measured performance and load-size observations;
- any remaining limitations;
- updated STATUS.md.

The task is not complete until the full browser game meets the specification. Start now by checking out `ward4-3d-overhaul`, reading the instructions and measuring the baseline, then implement the migration through to a verified result.

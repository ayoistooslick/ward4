# Ward 4 — permanent agent instructions

These instructions apply to every coding agent working in this repository. Read this file before inspecting or editing code.

## Authority and scope
- The active migration branch is `ward4-3d-overhaul`. Do all work for the 3D migration on this branch. Never push this migration to `main`.
- `main` is the untouched reference and fallback. Do not merge, rebase, force-push, reset, or rewrite it.
- Read `SCOPE.md`, `README.md`, `docs/3d-migration/SPEC.md`, and `docs/3d-migration/STATUS.md` before implementation.
- The game is still Ward 4. Preserve its existing storyline, cast, rules, timing, patient identities, three-shift structure, outcomes, text, sound, saves, accessibility, and overall purpose. This is a presentation and interaction migration, not a new game concept.
- Do not turn it into an MMORPG, open-world game, combat game, medical training guide, or different story.
- Do not delete the existing 2D project or legacy Phaser build. Keep a working fallback until the new browser build has passed acceptance.

## Required working method
1. Inspect the real repository, current branch, scenes, scripts, tests, assets, exports, and current git status before changing anything.
2. Read the relevant source files in full. Do not infer APIs or scene contracts from filenames.
3. Write a concise implementation plan into `docs/3d-migration/STATUS.md` before substantial code changes.
4. Work in complete vertical slices. A slice is not complete until code, assets/placeholders where explicitly temporary, tests, browser build, and documentation agree.
5. Prefer existing project patterns and the smallest safe architectural seam. Keep the simulation authoritative and presentation-independent.
6. Do not replace functioning systems just because a rewrite looks cleaner. Reuse them through explicit adapters.
7. Make changes in small coherent commits on `ward4-3d-overhaul`; never commit generated caches, local secrets, or unlicensed assets.
8. Run the relevant checks after each slice. Run the full test suite and a real browser export before declaring completion.
9. Inspect the actual rendered result at desktop and mobile landscape sizes. A successful compile is not visual verification.
10. Update `STATUS.md` with exact completed work, commands run, results, remaining defects, and next action. Never claim a test or browser check that was not executed.

## Architecture constraints
- The existing deterministic simulation is authoritative. Preserve its data contract and event semantics.
- Keep patient data and simulation rules out of character/scene scripts. Presentation reads simulation state and reacts to events; it must not invent deadlines or decide outcomes.
- Preserve existing persistence schema unless a versioned, tested migration is genuinely necessary. Do not silently invalidate existing saves.
- Build a presentation adapter between the current game controller/simulation and new 3D nodes. Do not assume a `Node2D` can be replaced with a `Node3D` without changing its callers.
- Keep the existing UI flow and accessibility behaviour. UI may be restyled, but all existing functions and exact player-facing copy must remain.
- Keep the game landscape-only and browser-first. The required target is a static browser export using Godot 4.3 Compatibility/WebGL 2 unless a documented, tested upgrade is approved.
- Avoid runtime GDExtension dependencies unless the extension is explicitly built for WebAssembly and proven in the actual browser export.
- Use `CharacterBody3D` for the nurse's controllable movement and collision. Use authored skeletal animation for intentional actions. Use bounded, deterministic procedural secondary motion for hair/clothing where practical. Do not use uncontrolled ragdolls for routine patient/treatment presentation.
- Use glTF 2.0 as the preferred portable 3D asset interchange format. Keep import settings and source provenance documented.
- All assets must be original or have a licence that permits this use. Record source, creator, licence, attribution requirements, and modifications in an asset credits file. Never rip, extract, trace, or reuse Legend of Neverland assets, models, textures, animations, maps, UI, or proprietary files.

## Visual quality bar
- No primitive capsule/box people, mannequin placeholders, low-poly filler, default-material characters, generic marketplace mashups, or cheap single-pass toon filters in the final build.
- Temporary greyboxing is allowed only in an explicitly marked development stage and must be replaced before visual acceptance.
- Maintain a coherent art bible across nurse, patients, beds, equipment, room, lighting, materials, animation, and UI.
- Aim for polished anime-inspired 3D character rendering and rich, readable hospital environments. The target is the level of finish and visual confidence of a high-quality commercial anime mobile game, adapted to a single-room browser game and its performance budget. Do not claim parity with a commercial game unless the rendered evidence supports it.
- Preserve the nurse's recognisable adult character identity and professional nurse outfit from the original brief. The user requested a fuller, proportionate adult silhouette; interpret this tastefully and non-sexually, with professional clothing and no exaggerated anatomy.
- Patient characters include a 16-year-old. Keep every patient design age-appropriate and non-sexualised.
- Keep the hospital believable and legible. Do not let decorative effects obscure beds, names, interaction targets, or patient condition cues.

## Browser and performance constraints
- Target Godot 4.3 Compatibility renderer and WebGL 2 first, because that is the repository baseline. Do not switch to Forward+ or assume desktop-only rendering features exist in web.
- Test in a real browser, not only the editor. Check desktop Chromium and a representative mobile landscape viewport.
- Use measured budgets for draw calls, visible triangles, texture sizes, shader complexity, and animation updates. Profile before optimising blindly.
- Prefer baked/static environment lighting and a small number of carefully chosen dynamic lights. Avoid depending on expensive global illumination or screen-space effects unavailable in the web renderer.
- Use LOD or mesh simplification where useful, texture compression supported by the web export, visibility culling, instancing for repeated props, and limited shadow casters.
- Keep input usable with mouse, touch, and keyboard. Preserve portrait lock/rotate prompt and pause-on-interruption behaviour.
- Do not introduce network services, accounts, analytics, paid APIs, or paid asset dependencies.

## Definition of done
A change is not done because the code was written. It is done only when:
- the game starts and all existing flow works;
- the nurse can walk in third person to all four beds without clipping through room geometry;
- the four patients remain correctly assigned and display their names and permitted information;
- treatment interactions trigger the original deterministic simulation and exact durations/outcomes;
- pause, resume, retry, continue, save/restore, audio, settings, and accessibility still work;
- no patient deadline/diagnosis/priority is leaked through labels, tooltips, UI, or accessibility text;
- the browser export loads without console errors and is tested at desktop and mobile landscape sizes;
- existing tests pass and new tests cover the 3D presentation adapter and interactions;
- visual inspection confirms the final art is cohesive, detailed, and not placeholder-quality;
- documentation and asset credits are current.

## Communication
- Be direct. Report what changed, why, exact files, tests and browser verification.
- Surface blockers early, with evidence and the best viable fallback.
- Never stop after an investigation or a partial scaffold when the task is to implement. Continue through the agreed scope and leave a working, testable result.
- Do not silently reduce the visual target, omit features, substitute generic assets, or ask the user to perform research the agent can do.

# Ward 4 — 3D browser migration specification

**Branch:** `ward4-3d-overhaul`  
**Baseline:** current `main`, Godot 4.3, browser export  
**Purpose:** replace the current 2D presentation with a polished, anime-inspired 3D third-person presentation while preserving Ward 4's original story and deterministic gameplay.

## 1. Non-negotiable game identity

Ward 4 remains the same game:
- One hospital room.
- Exactly four patients, two beds at each end of the room.
- One nurse positioned centrally at the beginning of a shift.
- Three shifts, four unique patients per shift, twelve original patients total.
- The player controls the nurse in third-person perspective and walks to a patient's bed.
- Treatment begins when the nurse reaches the bed and the original treatment interaction plays while she is there.
- Patient names appear above the patients. Additional patient information is shown in a restrained, readable way without revealing hidden diagnosis or urgency data.
- The original storyline, cast identities, patient conditions, surface statements, timing, rules, results, and ending remain unchanged.
- This is not an MMORPG, open-world game, combat game, or medical instruction simulator.

## 2. Existing project baseline and what must be preserved

Repository inspection of `main` establishes:
- Godot project at `godot/`, currently Godot 4.3 with GL Compatibility.
- Main scene: `godot/scenes/Main.tscn`.
- Existing presentation scenes include `Ward.tscn`, `BedSlot.tscn`, `Nurse.tscn`, `PatientRig.tscn`, and UI scenes.
- Existing 2D nurse uses `Skeleton2D`, `Bone2D`, and `AnimationPlayer`, with named idle/walk/turn/settle/treat/reaction clips.
- Existing patient rigs use layered artwork and per-patient movement styles.
- Existing simulation is in `godot/scripts/sim/sim_engine.gd`; patient/cast data and room navigation are in `godot/scripts/data/cast_data.gd`.
- Existing controller is `godot/scripts/game/main.gd`; presentation logic includes `ward.gd`, `bed_slot.gd`, `nurse_rig.gd`, and `patient_rig.gd`.
- Existing save and sound autoloads are `Save` and `Sound`.
- The repository includes a legacy Phaser implementation and a Godot browser export pipeline.

Preserve and reuse:
- `SimEngine` deterministic rules, deadlines, treatment durations, events and outcomes.
- `CastData` patient identities, surface form lines, age, round membership and assignment logic.
- `SaveCodec`, save/restore, settings, audio and accessibility behaviour.
- Three-shift flow, title/pre-shift/active/result/ending screens, pause, retry and continue.
- Existing exact player-facing copy and sound cues.
- Existing tests as regression protection.

Do not rewrite the simulation to make it fit the new renderer. Build a clean 3D presentation adapter and preserve the simulation's data contract. Do not replace the root controller's `Node2D` assumptions with `Node3D` assumptions without explicitly refactoring and testing the interface.

## 3. Original storyline and gameplay rules

The authoritative detailed game rules and cast are in `SCOPE.md`. Preserve them exactly. In particular:
- A shift lasts 59 seconds. The clock starts when Start is pressed.
- There is one shared clock.
- Treatment takes 8 seconds and cannot be cancelled after it starts.
- Walking time counts against the clock.
- Treatment must have started by 10.0 seconds for the first critical patient and by 25.0 seconds for the second critical patient.
- The other two patients do not die during that shift but must still be treated.
- A death locks that bed and does not end the shift.
- A shift clears only when all four patients are treated with zero deaths; the fourth treatment can end the shift immediately.
- Continue is required before the next shift.
- Retry resets the run according to existing behaviour.
- Three shifts must be cleared in one run to win.
- No score, stars, combos, hidden urgency meter, diagnosis disclosure, or new mechanics.

The cast remains:
- Shift 1: Paul, Ivan, Sophie, Derek.
- Shift 2: Ellen, Noah, Claire, Marcus.
- Shift 3: Grace, Leo, Amara, Ben.

Patient identity and round membership must not change. The actual bed assignment remains driven by the existing deterministic assignment rules.

## 4. Room composition and camera

### Room layout
- Build one complete, enclosed hospital room and reuse it for all three shifts.
- Exactly four patient beds: two at one end of the room and two at the opposite end, matching the established left/right grouping and clear central aisle.
- Nurse's initial standing position is in the middle of the room, with unobstructed routes to all four beds.
- Include convincing hospital architecture and equipment: walls, floor, ceiling, windows or appropriate room lighting, curtains/screens where appropriate, cabinets, bedside tables, monitors, IV stands, chairs, wall fixtures and restrained environmental details.
- The environment must read as a real, coherent hospital room rather than a decorative fantasy room.
- Bed and furniture placement must preserve navigable floor space. The nurse must not clip through beds, patients, walls or equipment.
- Use consistent scale and plausible proportions. Establish a documented world-unit scale.

### Third-person camera
- Third-person follow camera behind and slightly above the nurse, with the nurse visible from head to feet in normal traversal.
- Camera follows smoothly without excessive lag, jitter or clipping through room geometry.
- Keep all four patient beds navigable and discoverable. Use camera framing, controlled rotation/zoom or a deliberate interaction camera adjustment when approaching a bed, without losing player orientation.
- Camera should frame the nurse and the active bedside interaction clearly.
- Do not make the camera first-person, fixed isometric, or a distant top-down view.
- Provide sensible mouse/touch camera controls for the browser. Avoid making camera operation mandatory just to select a patient.
- Keep the room readable on desktop and mobile landscape aspect ratios.

## 5. Character and visual art direction

### Overall visual target
- Aim for high-quality, polished anime-inspired 3D character and environment presentation comparable in finish, material richness, colour control, lighting and animation confidence to a premium anime mobile game such as Legend of Neverland.
- Use TLON as a visual-quality reference only. Do not copy its characters, models, textures, animations, maps, interface, proprietary assets or other protected expression.
- Original Ward 4 characters and hospital design must remain recognisably Ward 4.
- No generic low-poly characters, primitive placeholders, cheap marketplace mashups, default Godot materials, or simple toon filters over generic models in the final build.
- A temporary greybox may be used for layout validation only. It must be clearly temporary and replaced before visual acceptance.

### Nurse
- One original, fully modelled adult female nurse character.
- Preserve the original nurse identity: short rounded auburn/chestnut bob with side part, bright blue eyes, friendly face, white knee-length lab coat, vivid magenta collared top, dark charcoal knee-length skirt, pale shoes and clipboard.
- Keep the same face, hair, outfit, proportions and silhouette across all animations.
- User's requested silhouette: a fuller, proportionate adult bust, tastefully integrated into the professional uniform. No nudity, cleavage-focused camera, fetish framing or exaggerated anatomy.
- Professional, competent, friendly presentation.
- Full skeletal rig with expressive face/eyes where feasible, properly weighted deformation, believable hands and feet, and animation-ready topology.
- Required animations: idle, walk, turn, stop/settle, approach bedside, treatment interaction, return to idle, and restrained contextual reactions.
- Feet must stay grounded; no foot sliding, skating, snapping, or unnatural pose transitions.

### Patients
- All twelve original patients must have distinct, fully modelled 3D appearances, not one generic model with only colour swaps.
- Preserve their ages, names, individual character identities, patient-specific props and condition cues from `SCOPE.md`.
- Patients remain in their beds. Use bed-supported poses and body deformation that respects mattresses, pillows, sheets, blankets and supports.
- Give each patient individual idle/breathing/condition animation, treatment-state animation, treated reaction and non-graphic dead state as appropriate to the original game.
- The 16-year-old patient must have an age-appropriate, non-sexualised design.
- Do not make visual distress intensity reveal hidden deadline or diagnosis data. The existing surface form line remains the only patient text shown before a shift starts.

### Character rendering
- Consistent high-quality stylised/anime rendering across every character.
- Carefully authored skin, hair, eye, cloth, shoe and accessory materials.
- Deliberate face topology, hair silhouette and strand/clump design, readable eyes, controlled highlights, soft shadow transitions and tasteful outline treatment.
- Use a custom native Godot spatial shader/material system suitable for the WebGL 2 Compatibility renderer. Do not rely on unsupported Forward+ effects.
- Use baked or carefully controlled lighting, subtle rim lighting and restrained post effects. Avoid flat single-colour cel shading.
- Use original models or properly licensed assets. Keep asset provenance and licence details in `godot/assets/credits/ASSET_CREDITS.md` or a new equivalent credits file.

## 6. Animation, physics and interaction

### Nurse movement
- Use `CharacterBody3D` (or an equally robust Godot-native web-compatible approach) with collision shapes and floor detection.
- Movement must respect walls, beds, equipment and room boundaries.
- The player can navigate to all four bedside interaction points.
- Use smooth acceleration/deceleration and animation blending. Avoid teleporting the nurse between positions.
- Use a navigation mesh or tested deterministic path graph appropriate to this small room. Do not add a complex navigation dependency without need.
- Keep the simulation's existing movement/timing rules authoritative. If 3D path lengths change travel time, adapt the presentation mapping or explicitly test and preserve the current balance and deadlines.

### Body physics
- Use proper skeletal skinning and animation-driven body movement.
- Add bounded secondary motion for hair, coat tails and appropriate cloth elements if it improves realism.
- Use lightweight, deterministic spring/bone motion in GDScript or native web-compatible Godot features.
- Use collision-aware character movement and interaction positions.
- Do not use uncontrolled full-body ragdolls for patients or nurse. Treatment poses must remain stable and intentional.
- Use physical-looking bedside interactions, with the nurse aligning to the bed and using a plausible arm/hand pose. Avoid clipping hands through patient meshes or equipment.
- Keep physics stable in browser and at variable frame rates.

### Treatment interaction
- Walking to the bed is part of the active gameplay and consumes the original simulation time.
- On arrival, play a clear bedside treatment animation for the original eight-second treatment duration.
- Treatment cannot be cancelled or redirected once started.
- The simulation decides when treatment starts/completes and the result. The 3D presentation must follow those events.
- Do not add real-world medical procedures or instructional detail. This is a fictional game interaction, not medical training.

## 7. Patient names and information

- Display each patient's name above their character in world space, using a legible billboard/nameplate.
- Keep labels stable and readable as the camera moves; prevent z-fighting, occlusion by the model and overlap with other labels.
- Additional information may include age and the exact existing surface statement when the pre-shift flow calls for it.
- During active gameplay, only show information allowed by the existing design. Do not expose internal diagnosis, urgency, deadline, hidden truth, priority, or countdown.
- Maintain selection feedback and treatment-state feedback without creating an urgency indicator.
- Preserve keyboard focus and accessibility descriptions without leaking hidden patient data.

## 8. Browser technology and performance

- Primary target: Godot 4.3 browser export using Compatibility renderer / WebGL 2, as established by the current repository.
- Do not upgrade Godot as part of this migration unless the upgrade is separately justified, tested against all existing scenes/scripts/plugins and recorded in STATUS.
- Avoid runtime dependencies on GDExtensions unless the exact extension is built for WebAssembly and verified in the actual web export.
- Prefer glTF 2.0 for portable character and environment assets.
- VRM/MToon tooling may be evaluated for import-time character production, but do not assume its native spring-bone extension works in browser. If it is not web-compatible, use imported geometry/materials and a native Godot shader plus GDScript secondary motion.
- Use a small, measured number of lights and shadow casters. Prefer baked/static lighting where appropriate.
- Use LOD, mesh simplification, visibility culling, instancing for repeated props, sensible texture sizes and compressed textures.
- Avoid relying on real-time global illumination, expensive screen-space effects, excessive transparency, huge textures or unnecessary high-poly meshes.
- Set measurable performance targets after establishing a baseline on representative desktop and mobile browsers. Record frame rate, load size, draw calls/visible geometry where measurable, and memory observations.
- The game must remain usable on ordinary devices. Do not optimise solely for a powerful desktop GPU.

## 9. Technical implementation lane

Use a parallel 3D presentation migration on this branch:
1. Keep the existing simulation and data model.
2. Introduce a presentation adapter with a stable contract between the existing controller and the new 3D scene.
3. Build a 3D ward scene and a third-person nurse controller.
4. Build the four-bed layout and patient anchors.
5. Integrate character models and animation.
6. Connect bedside selection, movement, treatment, patient states and nameplates to the existing simulation events.
7. Port/reuse the title, pre-shift, HUD, pause, settings, result, ending and accessibility UI.
8. Preserve save/restore and interruption handling.
9. Export and test in browser.
10. Keep the original 2D/legacy path available until the 3D build passes all acceptance tests.

Do not attempt to convert every 2D scene in place in one unreviewable change. Create a clean, testable 3D scene layer and switch the main flow only when the adapter and first vertical slice work.

## 10. Acceptance criteria

### Functional
- Title, pre-shift, active shift, pause, resume, result, continue, retry and ending flows all work.
- Four patients and four beds only; two at each end of the room.
- Nurse begins centrally and can reach every bed in third person.
- Patient selection works with mouse, touch and keyboard.
- Nurse movement is collision-aware and does not pass through furniture.
- Treatment begins at arrival and lasts the original eight seconds.
- All original deadlines, outcomes, patient assignments and deterministic simulation rules remain correct.
- Names and permitted information appear above patients and remain readable.
- Save/restore, pause-on-interruption, audio and accessibility remain functional.
- No diagnosis/deadline/priority leakage.

### Visual
- Fully 3D nurse and twelve distinct 3D patient models.
- Cohesive hospital room with detailed furniture, medical equipment and lighting.
- High-quality anime-inspired character materials and rendering.
- Smooth, grounded movement and convincing animation.
- Proper bed-supported patient poses and bedside treatment interactions.
- No final placeholder meshes, primitive characters, mismatched asset packs or default materials.
- Browser screenshots and a playable build demonstrate the result.

### Browser and regression
- Godot web export loads in Chromium without console errors.
- Desktop landscape and mobile landscape tested.
- Existing automated tests pass.
- New tests cover the presentation adapter, nurse navigation, bed interaction, treatment-event mapping, labels and pause behaviour.
- Exact test commands, results and known limitations recorded in STATUS.

## 11. Asset and licence policy

- Prefer original assets made for Ward 4.
- Free and open-source tools are preferred. Do not subscribe to services or buy assets.
- Any third-party asset must have an explicit licence compatible with the project. Record creator, source URL, licence, attribution and modifications.
- Do not use assets from Legend of Neverland or other commercial games without permission.
- Do not assume that a GitHub repository's code licence also covers its demo models, textures, fonts or bundled art. Verify asset licences separately.
- Do not commit enormous unused source packs. Import only the assets needed for the scene and keep source/provenance where required.

## 12. Definition of done

The migration is complete only when the full Ward 4 game runs in a browser with the same story and gameplay, a polished third-person 3D hospital presentation, fully modelled characters, functional physics/animation/bedside interactions, all original game systems preserved, no placeholder-quality final art, and verified browser/test evidence. A scaffold, a static render, a single character demo, or a successful editor run is not completion.

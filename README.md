# Ward 4

A compact, tense, landscape-only 2D hospital prioritisation game. You are the only nurse on Ward 4. Four patients need treatment, the shared clock never stops, and you must decide who needs you first. Some patients are in far more danger than they look.

- **Primary engine:** Godot 4.3 (GDScript, GL Compatibility renderer). The full game lives in [`godot/`](./godot).
- **Legacy engine:** Phaser 4.3 + TypeScript + Vite, kept as a reference and fallback until the Godot build is verified. Its source is still at the repo root and builds to `dist/legacy/`.
- **Play time:** 3 shifts, about 2 minutes per full run.
- **World:** 1280 × 720 logical, 16:9, proportional scaling.
- **Persistence:** local only (`user://` → IndexedDB on the web build, a local file on desktop). No account, backend or server logic.
- **Art and audio:** all artwork, animation and sound are original project assets. No AI-generated images are used as final sprites or backgrounds.

The full game rules and acceptance checklist live in [SCOPE.md](./SCOPE.md).

| Title | Pre-shift form | Gameplay |
| --- | --- | --- |
| ![Title](qa/screens/title.png) | ![Pre-shift](qa/screens/preshift.png) | ![Gameplay](qa/screens/gameplay.png) |
| **Treating a patient** | **Shift cleared** | **Ending** |
| ![Treating](qa/screens/treating.png) | ![Cleared](qa/screens/cleared.png) | ![Ending](qa/screens/ending.png) |
| **Death alert** | **Shift lost (timeout)** | **Pause** |
| ![Death](qa/screens/death.png) | ![Timeout](qa/screens/timeout.png) | ![Pause](qa/screens/pause.png) |

More screens: [sound and accessibility](qa/screens/sound.png), [controls](qa/screens/controls.png), [rotate prompt](qa/screens/portrait.png).

## How to play

1. **Title screen** → **Start Shift**. A new run gets a new random seed, so the twelve patients are shuffled into new beds.
2. **Pre-shift form** shows each patient's bed letter, name, age and one surface line. Nothing else is revealed: no diagnosis, no deadline, no priority. The room and the clock are frozen.
3. Press **Start Shift**. The shared 59-second clock starts.
4. Select a patient or bed. The nurse walks there (walking costs shift time: about 1.2 s to a near bed, about 2 s to a far one). Treatment starts only when she arrives, lasts **8 seconds**, and cannot be cancelled or redirected. Other selections are ignored while she walks or treats.
5. Two patients in every shift are in critical danger:
   - one dies if treatment has **not started before 10.0 s**;
   - one dies if treatment has **not started before 25.0 s**;
   - the other two never die during the shift, but they must still be treated to clear it.
   Deadlines stay attached to the patient, not to the bed.
6. A death does not end the shift. That bed is locked, and the round is already lost. The exact alert is `Patient [Name] is dead.`
7. A shift is cleared when all four are treated with zero deaths. The fourth treatment ends the shift at once. Otherwise, when time runs out with an alive untreated patient: `Shift over. [Name] was not treated.`
8. **Continue** is required before the next shift. A cleared shift moves to the next pre-shift form; clearing shift 3 shows the ending.
9. **Retry** (or **Restart Run** in the pause menu) resets the whole run to shift 1 with the same patients in the same beds. Clearing all three shifts in one run without Retry wins the game.

There is no score, no stars, no combos and no hidden urgency meter. Every patient appears in exactly one shift of a run.

### Controls

| Input | Action |
| --- | --- |
| Mouse click / touch tap on a patient or bed | Select that bed |
| `Tab` / `Shift+Tab` | Move the keyboard focus ring between waiting patients |
| `Enter` / `Space` | Select the focused patient |
| `A B C D` or `1 2 3 4` | Select that bed directly |
| `Esc` | Pause / resume, or close a dialog |
| Pause button (HUD) | Pause menu: Resume, Sound, Controls, Restart Run, Return to Title |
| Sound button (HUD) | Pause and open Sound & Accessibility |

Touch targets are the full bed rectangles. New selections are ignored during a walk or treatment and are never queued.

## The Godot project

```
godot/
  project.godot               Godot 4.3 project, autoloads, 1280×720 canvas_items stretch
  export_presets.cfg          "Web" (no threads) and "Linux" export presets
  scenes/
    Main.tscn                 root controller (game/main.gd)
    ward/Ward.tscn            illustrated ward, beds, nurse, camera, particles
    ward/BedSlot.tscn         one bed: frame, mattress layers, patient rig, badges, bars
    characters/Nurse.tscn     Skeleton2D / Bone2D rig + AnimationPlayer
    characters/PatientRig.tscn  layered patient parts + AnimationPlayer + dead-state shader
    ui/Ui.tscn, TitleScreen.tscn, PreshiftScreen.tscn, Hud.tscn, ModalHost.tscn, PortraitOverlay.tscn
  scripts/
    data/cast_data.gd         the 12 patients, layout, bed rectangles, nav graph, seeded bed shuffle
    sim/sim_engine.gd         authoritative deterministic simulation (no scene access)
    data/save_codec.gd        save encode/decode/validate/repair + settings
    autoload/save_system.gd   autoload "Save": user:// save file and settings file
    autoload/sound.gd         autoload "Sound": music, ambience, SFX pool, volume buses
    game/main.gd              controller: phase flow, input, events, checkpoints, lifecycle
    game/ward.gd              ward scene: environment, camera framing, freezing, event reactions
    game/bed_slot.gd          bed presentation: name tag, badge, progress bar, selection ring
    game/nurse_rig.gd         nurse rig built in code, named animations, views and expressions
    game/patient_rig.gd       patient parts, per-style idle/treat/thumbs-up/relief/dead motion
    ui/ui_style.gd            paper panels, chunky buttons, Fredoka + Nunito typography
    ui/title_screen.gd, preshift_screen.gd, hud.gd, modal_host.gd, portrait_overlay.gd, ui.gd
  shaders/
    desaturate.gdshader       dead-state desaturation and dimming for patients
    curtain_sway.gdshader     gentle curtain movement by the window
    vignette.gdshader         soft warm vignette over the ward
  assets/
    art/*.png                 2× rasterised original artwork (env, beds, 25 nurse parts, 12 patients × parts + expressions, UI icons)
    fonts/                    Fredoka + Nunito (SIL OFL, licence texts included)
    audio/*.mp3               music, ward ambience and 10 interaction sounds
  art_src/*.svg               SVG sources for every rasterised asset
  tests/run_tests.gd          headless logic test suite (1990 assertions)
tools/art/                    hand-authored SVG art generators (Node) + review-sheet composer
qa/preview_*.png              art review sheets (ward, patients, faces, nurse)
qa/screens/*.png              browser captures of the finished game
```

### Art and animation pipeline

- **Artwork** is authored as original vector shapes in Node scripts (`tools/art/ward.mjs`, `bed.mjs`, `nurse.mjs`, `patients.mjs`, `ui.mjs`, shared helpers in `lib.mjs`), written to `godot/art_src/*.svg` and rasterised at 2× with `@resvg/resvg-js` into `godot/assets/art/`. Rebuild with `node tools/art/build_art.mjs [all|ward|beds|nurse|patients|ui]`.
- **The ward is built from separately authored components:** background room (walls, window, curtains rail, doors, cabinets, medical station, clock, plant, trolley, stool, floor tiles, shadows), a separate window-light layer, a separate swaying curtain layer, two bed layers per bed (back frame/pillow/blanket and front rail), dust motes (GPUParticles-style `CPUParticles2D` with an additive blend) and a vignette shader.
- **Nurse:** 25 transparent parts (head, hair layers, face features, body, arms, hands, legs, shoes, clipboard, hair bun, back-of-head view) on a `Skeleton2D` with `Bone2D` bones (hip, torso, head, two arms with forearms and hands, two legs with shoes). A single `AnimationPlayer` holds the named clips `idle`, `walk_h`, `walk_v`, `turn`, `settle`, `settle_up`, `treat`, `treat_up`, `treat_left`, `thumbs_up`, `happy`, `concerned`; the rig switches front / side / back views per direction. The nurse is the only standing character.
- **Patients:** every patient has their own body, head, arm(s), optional prop (Ivan's snake, Ben's sling, Grace's temple arm, Claire's upright pose, etc.) and four expression plates (wait, treat, relief, dead). Each of the twelve has an individual motion style (`quiet`, `panic`, `thrash`, `cough`, `still`, `wince`, `gasp`, `curl`) driving breathing, sway, head bob and tremor, plus treat, thumbs-up and relief loops. All patients stay lying in their beds. The dead state uses the desaturation shader, a calm closed-eye face and a rest badge (never graphic).
- **Tool note:** the brief listed OpenBone, Krita, Blender Grease Pencil and Inkscape as preferred tools. None could be installed in the build sandbox (no root, limited memory), so the working alternative is a code-authored SVG pipeline plus Godot's native `Skeleton2D`, `Bone2D`, `AnimationPlayer`, shaders and particles, with every source SVG kept in the repo for editing in Inkscape/Krita later.
- **Fonts:** Fredoka (headings) and Nunito (body), both SIL Open Font License; licence files are in `godot/assets/fonts/`.

### Simulation and rules (`godot/scripts/sim/sim_engine.gd`)

- Pure, deterministic and serialisable; no scene access.
- One shared clock, fixed 0.02 s sub-steps. Arrival and treatment completion resolve at their exact instant inside a step, so behaviour is identical at any frame rate.
- Deadlines fire once before arrival processing at the same timestamp. Starting treatment exactly at 10.0 s or 25.0 s is in time; after is too late.
- Events (`select`, `arrive`, `treat_start`, `treat_done`, `death`, `timeout`, `shift_clear`, `shift_loss`) drive sound, badges, toasts and HUD updates.
- The room and clock are frozen before Start. The fourth completion ends a cleared shift immediately; a loss ends when every patient is resolved or the clock reaches zero. Result messages use the exact copy from SCOPE.md.
- **Randomisation:** each run records a seed. Each shift shuffles its four original patients into beds A–D with Fisher–Yates using a `RandomNumberGenerator` seeded from `hash("ward4-run-%d" % seed) ^ (seed * 2654435761 & 0x7fffffff)`. Deadlines stay with the patient. Retry keeps the seed (same patients, same beds); a new run from the title or Play Again gets a new seed. The test suite proves every one of 48 seeds is clearable and that every wrong first choice loses the 10-second patient.
- **Balance:** home → C ≈ 1.25 s, D ≈ 2.11 s, A ≈ 2.15 s, B ≈ 2.72 s. Treating the 10 s patient, then the 25 s patient, then the other two clears a shift in about 39–41 s, leaving about 18–20 s on the clock.

### Interface

- **Title:** illustrated ward behind a warm scrim, big wordmark, premise, Start Shift / Controls / Sound.
- **Pre-shift:** the frozen ward zoomed to the left 70% of the screen plus a paper patient form (bed chip, name, age, quoted surface line). No diagnosis, deadline or priority is ever shown. Progress dots show cleared shifts.
- **HUD:** shift chip, shared shift clock, Sound and Pause round buttons, a hint bar, and a toast for alerts.
- **Pause:** Resume, Sound, Controls, Restart Run, Return to Title (with confirmation).
- **Sound & Accessibility:** music volume, sound-effects volume, mute all, reduced motion. Preferences persist.
- **Result:** "Shift Cleared" with remaining time and **Continue**, or "Shift Lost" with the exact message list and **Retry** / **Return to Title**.
- **Ending:** "Ward 4 Cleared" with **Play Again** / **Return to Title**.
- **Portrait lock:** in portrait the whole game is covered by a "Rotate your device" panel, the canvas switches to `expand` so the prompt fills the screen, and an active shift is paused and saved. Rotating back shows the pause dialog.

User interface is built entirely in code with custom `StyleBoxFlat` panels, chunky outlined buttons, Fredoka/Nunito fonts and drawn icons, so no stock Godot theme is visible.

### Sound

- `music.mp3` — gentle loop of fingerpicked acoustic guitar, soft piano, warm marimba and a quiet pad.
- `ambient.mp3` — low ward room tone.
- SFX: `select`, `walk` (soft footsteps while walking), `treatStart`, `treatDone`, `death` (soft low chime), `shiftClear`, `shiftLoss`, `pause`, `resume`, `ui`.
- Separate Music and SFX buses (plus mute) driven from the Sound dialog. Audio starts after the first tap or click, as browser autoplay rules require.

### Save, restore and interruption handling

- **Files:** `user://ward4_save.json` (run state) and `user://ward4_settings.json` (audio + accessibility). On the web build these live in IndexedDB.
- **Envelope:** `{schema: 1, saved_at, state}`. The state records phase, round, cleared rounds, run id, seed, all three shifts' patient-to-bed assignments, the live shift (elapsed, time left, per-patient status and treatment progress, interaction, travel path and timing, nurse position and facing, deaths, alert, result), paused flag and alert.
- **When it saves:** immediately on Start Shift, selection, treatment start/completion, death, result, Continue, Retry, Restart, Return to Title, pause, resume, settings changes, and every 0.25 s while a shift runs.
- **Restore:** every load is validated in full (types, ranges, bed/patient uniqueness, per-round cast membership, deadlines, travel geometry, status/progress consistency, result message shape). Active and pre-shift saves restore **paused** with a "Session Restored" dialog; result and ending screens restore as they were. A future schema version shows "Session could not be restored" and a fresh run; a corrupt or tampered save is rejected whole with the same safe dialog and never blocks play.
- **Interruptions:** window blur, tab hidden (`visibilitychange`), page hide/beforeunload, app focus loss and orientation change to portrait all freeze the shift, save, and show a paused dialog. The game never resumes on its own: the player must press Resume.

## Build, run and export

Install Godot 4.3 stable (standard build; the GPU-less sandbox uses the Linux x86_64 binary) and its export templates.

```bash
# 1. Import resources (creates .godot/ cache; needed once after cloning)
godot --headless --path godot --import

# 2. Run the tests (headless, ~8 s)
godot --headless --path godot --script res://tests/run_tests.gd

# 3. Play from source
godot --path godot

# 4. Export the web build (no thread support, runs on any static host)
godot --headless --path godot --export-release "Web" build/web/index.html

# 5. Export the Linux build
godot --headless --path godot --export-release "Linux" build/linux/ward4.x86_64
```

Serve `godot/build/web/` with any static file server, for example `python3 -m http.server 3000 -d godot/build/web`.


Patient voices: each of the twelve patients has an individual audio profile built from CC0 human recordings (breaths, coughs, grunts, gasps). Profiles, sources and licences are in `godot/assets/credits/ASSET_CREDITS.md`. A dedicated `Patients` audio bus and a `Patient voices` slider sit beside music and sound effects.

### Assembling the deployment folder

`deploy.json` publishes the `dist/` folder. It currently holds:

- the Godot web export at the root (`index.html`, `index.js`, `index.pck`, `index.wasm`, …);
- the legacy Phaser build at `dist/legacy/` (a working fallback).

To rebuild `dist/`:

```bash
npx vite build --outDir dist/legacy --emptyOutDir      # legacy Phaser fallback → dist/legacy
mkdir -p dist && cp -r godot/build/web/. dist/          # Godot web export → dist/
```

`dist/` and `godot/build/` are git-ignored. The two downloadable builds are committed under [`release/`](./release): `ward4-web.zip` (unzip and serve as a static site) and `ward4-linux-x86_64.zip` (unzip and run `./ward4.x86_64`).

### Art pipeline

```bash
node tools/art/build_art.mjs            # regenerate all art → godot/assets/art + godot/art_src
node tools/art/build_art.mjs patients   # or: ward | beds | nurse | patients | ui
node tools/art/preview.mjs              # review sheets → qa/preview_*.png
```

## Testing and verification

These checks were executed on the final code:

- **Godot headless test suite** — `godot --headless --path godot --script res://tests/run_tests.gd` → `WARD 4 TESTS: 1990 passed, 0 failed`. Covers: cast and round data; bed rectangles, stands, corridor graph clearance and walk times; frozen pre-shift and clock start; walk and treatment timing; selection lock during walk/treatment; deadline boundaries at 9.9 / 10.0 / 10.01 s and 24.9 / 25.0 / 25.01 s; non-critical patients never dying; dead-bed lock; shift continuing after a death; timeout loss; exact result copy; Continue/ending flow; Retry reset; pause freeze; frame-rate independence (20/30/60/144 fps); run randomisation over 48 seeds (solvable, 4 unique patients per shift, 12 unique per run, deadlines follow the patient, every wrong first choice loses the 10 s patient); save round-trip, tampered/corrupt/wrong-version rejection, settings validation.
- **Real browser run of the exported web build** (Chromium through the preview hostname, 1280 × 720 unless noted):
  - full three-shift run cleared in one run: pre-shift forms → walk → treat → thumbs-up badges → "Shift Cleared" (0:04 and larger margins) → Continue → final "Ward 4 Cleared" ending;
  - wrong first choice: the 10 s patient dies at 10 s, alert toast `Patient Paul is dead.`, dead bed desaturated with a rest badge, clicking the dead bed is ignored, shift lost when all remaining patients were treated, "Shift Lost" dialog with the exact message;
  - timeout loss with no input: list shows `Patient Paul is dead.`, `Patient Ivan is dead.`, `Shift over. Sophie was not treated.`, `Shift over. Derek was not treated.`; Retry returns to Shift 1 with the same patients in the same beds;
  - pause via HUD button and `Esc`; Sound opened from the HUD and from the pause menu (sliders and toggles respond and persist); Controls dialog; Return to Title confirmation; title screen; Play Again creating a new seed with different beds;
  - reload during an active shift and during pre-shift: "Session Restored" dialog, sim paused, status preserved exactly;
  - portrait (500 × 659): rotate prompt fills the screen; landscape phone size (844 × 390): letterboxed and legible;
  - no console or page errors in any of these runs.
- **Linux export** produced (`godot/build/linux/ward4.x86_64`, 69 MB, PCK embedded) from the final code.

Not verified, and reported as such:

- The native Linux binary was not launched in a windowed session (the sandbox has no display); it was exported successfully only.
- Audio was not listened to by ear in this environment. The Sound settings, buses and file loading were exercised in the browser; the mp3 files are the project's original tracks from `public/audio/`.
- The GitHub release [`v1.0.0-godot`](https://github.com/ayoistooslick/ward4/releases/tag/v1.0.0-godot) is published. Release-page asset upload is not available through the connected GitHub tool, so the two build archives are committed in [`release/`](./release) and linked from the release notes instead of being attached as release assets.

## Legacy Phaser version (reference and fallback)

The original Phaser 4.3 + TypeScript implementation remains untouched at the repo root (`src/`, `tests/`, `index.html`, `vite.config.ts`). It is still playable and is included in the deployment under `/legacy/`.

```bash
npm install
npm run dev            # Phaser version at http://localhost:3000
npm run typecheck
npm test               # Phaser engine, persistence and asset tests (vitest)
npm run build          # typecheck + Vite build → dist/ (Phaser version)
```

`npm run build` writes the Phaser build to `dist/` root; for the current combined deployment build it to `dist/legacy` as shown above so the Godot build stays at the root.

## Art provenance and credits

- All artwork in `godot/assets/art/` is authored for Ward 4 in this repository from original vector shapes (`tools/art/*.mjs`, sources in `godot/art_src/`). Nothing is traced or copied from *Heart's Medicine* or any other game.
- The twelve patients, their names, ages, surface lines, conditions, personalities and urgency come from [SCOPE.md](./SCOPE.md) and are preserved unchanged: Paul, Ivan, Sophie, Derek (shift 1); Ellen, Noah, Claire, Marcus (shift 2); Grace, Leo, Amara, Ben (shift 3).
- Fonts: Fredoka and Nunito, SIL Open Font License 1.1 (licence texts in `godot/assets/fonts/`).
- Audio: original tracks and cues carried over from the project's `public/audio/` set.
- Legacy art generation scripts (`tools/gen/`) belong to the Phaser version only and are not used by the Godot build.

## Deployment

`deploy.json` serves `dist/` through `deploy/worker.mjs` as a static site. No server runtime, environment variable or external service is needed to play. The web build is single-threaded (no SharedArrayBuffer or special headers required).

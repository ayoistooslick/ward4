# Ward 4

A compact, tense, landscape-only 2D hospital prioritisation game for the browser. You are the only nurse on Ward 4. Four patients need treatment, the clock never stops, and you must decide who needs you first. Some patients are in far more danger than they look.

- **Play time:** 3 shifts, about 2 minutes per full run.
- **Engine:** Phaser 4.3.0 + TypeScript + Vite.
- **World:** 1280 × 720 logical, 16:9, proportional scaling.
- **Persistence:** browser LocalStorage only. No account, backend or server logic.
- **Hosting:** static build, ready for Freebuff preview/production and the custom domain.

The full game rules and acceptance checklist live in [SCOPE.md](./SCOPE.md).

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

Use a landscape window or rotate a phone. Portrait shows a blocking "Rotate your phone" prompt.

Production build:

```bash
npm run build      # typecheck + Vite build into dist/
npm run preview    # serve dist/ at http://localhost:4173
```

Checks:

```bash
npm run typecheck
npm test           # engine, persistence and asset/scope tests (vitest)
npm run art:validate
```

## How to play

1. **Title screen** → **Start Shift**.
2. **Pre-shift form** shows each patient's bed letter, name, age and one surface line. Nothing else is revealed: no diagnosis, no deadline, no priority. The room and clock are frozen.
3. Press **Start Shift**. The shared 59-second clock starts.
4. Select a patient or bed. The nurse walks there (walking costs shift time). Treatment starts only when she arrives, lasts **8 seconds**, and cannot be cancelled or redirected. Other selections are ignored while she walks or treats.
5. Two patients in every shift are in critical danger:
   - one dies if treatment has **not started by 10.0 s**;
   - one dies if treatment has **not started by 25.0 s**;
   - the other two never die during the shift, but they must still be treated to clear it.
6. A death does not end the shift. That bed is locked, and the round is already lost. The exact alert is `Patient [Name] is dead.`
7. A shift is cleared when all four are treated with zero deaths. The fourth treatment ends the shift at once. Otherwise, when time runs out: `Shift over. [Name] was not treated.`
8. **Continue** is required before the next shift. A cleared shift moves to the next pre-shift form; clearing shift 3 shows the ending.
9. **Retry** (or **Restart run** in the pause menu) resets the whole run to shift 1. Clearing all three shifts in one run wins the game.

There is no score, no stars and no hidden urgency meter. Everyone's survival depends on reading the room.

### Controls

| Input | Action |
| --- | --- |
| Mouse click / touch tap on a patient or bed | Select that bed |
| `Tab` / `Shift+Tab` | Move the keyboard focus ring between waiting patients |
| `Enter` / `Space` | Select the focused patient |
| `A B C D` or `1 2 3 4` | Select that bed directly |
| `Esc` | Pause / resume, or close a dialog |
| Pause button (HUD) | Pause menu: Resume, Sound settings, Restart run, Return to title |

Touch targets are the full bed rectangles, and buttons are at least 48 logical pixels tall. New selections are ignored during a walk or treatment and are never queued.

## Game screens

- **Title** – Ward 4 branding, Start Shift, Controls, Sound, illustrated nurse and ward backdrop.
- **Pre-shift** – the live ward (zoomed to fit beside the panel) with all four patients and the nurse, plus the patient form and Start Shift. The HUD clock is visible at 0:59 and frozen.
- **Active shift** – full ward, HUD with shift number, shared countdown clock and Pause/Sound, selection ring, treatment progress bar, treated thumbs-up badges, death alert toast, timed hint bar.
- **Pause** – Resume, Sound settings, Restart run, Return to title (with confirmation). Also used for auto-pause, session restore and reconnection.
- **Shift result** – Clear: "Shift Cleared" + Continue. Loss: "Shift Lost" with the exact death and/or untreated messages, Retry and Title screen.
- **Ending** – "Ward 4 was cleared with nobody lost." + Play again.
- **Overlays** – offline blocking screen, portrait rotate prompt, restore-error and storage-warning dialogs.

## What is in the build

### Ward and characters

One ward only, reused for every shift: elevated oblique view, four purple padded beds (A–D), blue patient gowns, pale tiled floor, blue-grey equipment and a back wall with window and station. All artwork is project-owned.

- **13 characters:** one nurse and 12 unique patients.
- The nurse is the only standing character. Her illustration keeps the locked identity: short rounded auburn/chestnut bob, large blue eyes, white knee-length lab coat, magenta top, charcoal skirt, pale shoes, clipboard.
- All 12 patients are illustrated lying in their own purple beds, each with their own age, body, hair, gown, face and posture from SCOPE.md (Paul clutching his chest, Ivan with the snake on his calf, Sophie thrashing, Derek flushed and coughing, Ellen still and drooping, Noah swollen with welts, Claire sitting up clutching her chest, Marcus curled up, Grace pale with a hand at her temple, Leo upright and gasping, Amara slumped with a limp raised arm, Ben wincing and holding his arm).
- **Character art pipeline:** full-colour illustrations are AI-generated from hand-written prompt files (`tools/gen/prompts/*.txt`) and processed by `tools/gen/process_art.mjs` (background keying, neutral-shadow cleanup, trimming, high-quality resize to 2× game resolution). Output lives in `public/assets/art/` (`nurse.png`, `<patient>.png`, `ward.png`). `tools/gen/hf_flux.mjs` is an optional free FLUX fallback generator; raw generations are local-only and not committed.

### Character animation

Characters are not static images with CSS transforms. `src/game/ward/actors.ts` and `src/game/ward/WardScene.ts` run a Phaser display-tree actor system with state machines, per-state motion curves and drawn overlay layers:

- **Nurse states:** `idle`, `blink`, `look_around`, `walk_left`, `walk_right`, `walk_toward`, `walk_away`, `settle`, `exam`, `treat`, `thumbs_up`, `concerned`, `happy`, `clipboard`. Walking has stride bob, lean, facing flips, a step sound cadence and settle-on-arrival; treating leans toward the bed with check glints; events trigger thumbs-up, concerned and happy reactions; idle behaviours include clipboard glances, looking around and blinking.
- **Patient states** (all lying in bed): `waiting`, `selected`, `treating`, `treated`, and `dead` (calm, non-graphic "Unavailable" veil and badge). Every patient has an individual motion profile (breathing rate/amplitude, sway, head tilt, tremor, plus one of still / quiet / labored / thrash / cough / curl / gasp / wince body language) so no two move alike, and none ever leaves the lying pose. Patients react subtly when the nurse is beside them, show a labelled treatment progress bar while being treated, give a thumbs-up badge with sparkles when treated, and blink (open-eyed patients give a subtle brow twitch; patients drawn with shut eyes are treated as already blinking). The nurse also has a `blink` state: a quick lid overlay drawn over her eyes from the eye boxes in `src/game/data/artMeta.ts`, plus a periodic automatic blink.
- State changes use eased transitions and never change identity, limb placement or pose orientation; the bed hit rectangles stay fixed so selection is always accurate.

### Simulation and rules (`src/game/sim/engine.ts`)

- Pure, deterministic, serialisable state; no Phaser/DOM access.
- One shared clock. Fixed 0.02 s sub-steps. Arrival and treatment completion resolve at their exact instant inside a step, so boundary behaviour is identical at every frame rate.
- Deadlines trigger once, before arrival processing at the same timestamp. Starting treatment exactly on a deadline (10.0 s or 25.0 s) is in time; starting after it is too late.
- Treatment start, completion, death, timeout and result events are emitted for audio/visual feedback and tested directly.
- The room and clock are frozen before Start. Final two patients are flexible in order. The fourth completion ends a successful shift immediately; a death never ends the shift by itself. All of this is covered by `tests/engine.test.ts`.

### Ward geometry and balance (`src/game/ward/layout.ts`)

- Bed hit rectangles, art placement, nurse stand points and home station are shared by the simulation and renderer.
- The nurse walks a corridor waypoint graph that stays clear of all four bed rectangles (tested for every node pair). Typical walk times at 340 px/s: home → C ≈ 1.27 s, home → A ≈ 2.15 s, home → D ≈ 2.11 s, home → B ≈ 2.73 s.
- Measured intended route (A → B → C → D): treatments start at ≈ 2.15 s, 10.97 s, 20.45 s, 30.78 s; the shift clears at ≈ 38.78 s with ≈ 20 s left. A → B → D → C also clears at ≈ 39.6 s.
- Every wrong first choice loses the 10-second patient: first C → A arrival at 10.17 s, first D → A already dead at 10.0 s, first B → A already dead at 10.0 s. Tested.

### Architecture

```
index.html                     stage + DOM UI markup (HUD, screens, modals, overlays)
src/main.ts                    bootstraps the controller
src/style.css                  all UI styling (1280 × 720 logical stage, scaled as one unit)
src/game/
  controller.ts                game orchestration: input, lifecycle, persistence, connectivity, keyboard
  connectivity.ts              online/offline events + same-origin check (connectivity.json)
  persistence.ts               versioned, validated LocalStorage save/restore
  settings.ts                  audio preferences
  audio/AudioEngine.ts         original Web Audio synthesised ambience and SFX
  data/cast.ts                 nurse + 12 patients, round data, motion profiles, internal truth/limits
  data/artMeta.ts              eyelid boxes and skin tones for the blink animation
  sim/engine.ts                authoritative deterministic simulation
  ward/layout.ts               coordinates, bed rectangles, corridor graph, path helpers
  ward/actors.ts               NurseActor / PatientActor: state machines, motion, overlays, icons
  ward/WardScene.ts            Phaser scene: background, patients, nurse, hit zones, guides
  ui/Ui.ts                     DOM screens, HUD, modals, toast, audio controls
  generated/                   reserved (no generated runtime code required)
public/
  assets/art/*.png             production illustrations (nurse, 12 patients, ward)
  connectivity.json            static same-origin connectivity probe target
  favicon.svg
tests/                         engine, persistence, assets/scope tests (vitest)
tools/gen/                     prompt builder, FLUX fallback helper, art processing script
.github/workflows/ci.yml       CI: npm ci, typecheck, tests, build, asset presence check
```

### Browser lifecycle, autosave and offline gate (`controller.ts`, `persistence.ts`, `connectivity.ts`)

- **Auto-pause:** `visibilitychange` (hidden), `window.blur`, and hidden document states freeze the simulation, save, open the pause dialog and never auto-resume. Returning requires **Resume**.
- **Save:** saves immediately on Start, selection, treatment start/completion, death, pause, resume, result, Continue, Retry, return to title, plus a 250 ms checkpoint while an active shift is running. The save envelope is `{schema: 1, savedAt, state}` stored under `ward4.save.v1`.
- **Restore:** validated on every load with a single validator. Active and pre-shift saves are restored **paused** with a "SESSION RESTORED" Resume dialog; result and ending screens are restored as they were. Corrupt or old-version saves are rejected whole and produce a "Previous session could not be restored" dialog with a safe new run. Missing storage produces a warning before the first shift.
- **Offline:** a blocking overlay appears on `offline` events or a failed same-origin check (`./connectivity.json`, every 8 s). The simulation pauses and saves; input is blocked; reconnecting hides the overlay only after a successful check and keeps the game paused behind a "CONNECTION RESTORED" Resume dialog. No backend or account is involved.
- **Scaling:** the stage is a fixed 1280 × 720 box scaled with `transform: translate(...) scale(...)` to fit any landscape viewport, letterboxed on a dark backdrop. Portrait is blocked by CSS `@media (orientation: portrait)`; gameplay content never reflows into portrait.
- **Audio:** `AudioEngine` synthesises all sounds with Web Audio (no third-party audio files): soft ward air noise, low electrical hum, sparse monitor beeps, select, soft walk tap, treatment start, positive treatment completion, serious death alert, shift-clear arpeggio, shift-loss phrase, pause, resume and UI tones. Music and SFX volumes plus mute are in the Sound dialog and persist in `ward4.audio.v1`. Every cue has a visual/text equivalent (labels, progress bar, badges, toasts, result messages).

## Testing and verification

- `tests/engine.test.ts` (28 tests): cast/rounds, corridor clearance, travel times, frozen pre-shift, clock start, walk/treatment timing, input lock during walk and treatment, deadline boundaries at 9.9 / 10.0 / 10.01 s and 24.9 / 25.0 / 25.01 s, non-critical patients never dying, single death events, dead-bed lock, shift continuing after death, clock-zero loss, exact result copy, Continue/ending flow, Retry reset, pause freeze, frame-rate consistency at 20/30/60/144 fps.
- `tests/persistence.test.ts` (11 tests): active walking restore (paused), mid-treatment restore, round 2 pre-shift restore, result/ending restore, retry replacement, title clears save, corrupt/missing/wrong-version handling, tampered patient/travel/timing/result rejection, unavailable/quota storage handling.
- `tests/assets.test.ts`: presence and dimensions of all 13 character PNGs + ward, removal of old placeholder assets, no external runtime resources in `index.html`, connectivity resource, nurse identity tokens, exact pre-shift form copy with no diagnosis/deadline leaks, four unique patients per round, bed/stand layout bounds.
- Browser verification was done against the actual running build with a real browser: art loading, bed click hit zones, walk → treat → thumbs-up, wrong-order death and result copy, Retry, pause (`Esc`), keyboard bed selection, refresh restore of a mid-walk shift, offline overlay and reconnect flow, and mobile landscape scaling. Use `npm run dev` + the Freebuff browser panel to repeat it.

## Art notes and provenance

- The visual target was the detailed illustrated 2D casual-game look of *Heart's Medicine: Doctor's Oath*: expressive faces, large eyes, clean dark outlines, soft cel shading and glossy highlights. No assets, sprites, UI or drawings from that game (or any other game) are included or traced; all Ward 4 artwork is generated for this project from its own prompts and then processed locally.
- Patient identities, symptoms, surface lines, ages, deadlines and outcomes come from SCOPE.md; pre-shift text is the surface line only.
- The raw generator output is not committed. Committed art is the processed, transparent-background production set in `public/assets/art/`.

## Deployment

`npm run build` produces a fully static `dist/` (relative asset paths via `base: './'`). Serve `dist/` from any static host, including the existing Freebuff preview/production hosting and custom domain. No server runtime, environment variable or external AI service is needed to play. Keep `connectivity.json` reachable next to `index.html` (the offline gate checks it). PWA/service-worker support is intentionally deferred.

## Known constraints

- Landscape only; portrait shows the rotate prompt.
- Audio starts only after the first user gesture (browser autoplay rules).
- If the host itself is unreachable, the page may stay open but the offline overlay blocks play; reloading while offline requires the connection to return.
- The pre-shift panel assumes the four bundled patient illustrations are present; the asset test and CI fail if any is missing.

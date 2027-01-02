# Ward 4 — game scope

A small browser game. One nurse, one room, four beds, three shifts. You are not entering it in Checkpoint. This document is the build plan.

Visual target: casual 2D cartoon game art. Use the second reference image for the ward's oblique top-down camera, room layout language, bed proportions, purple mattresses, blue patient gowns, blue-grey equipment, and saturated but slightly softened palette. The room should read clearly at gameplay scale, with four distinct beds and enough open floor for the nurse to walk between them.

The first reference image is the locked nurse-character reference. Preserve her recognizable design as closely as possible: a young adult woman with a short, rounded auburn/chestnut bob and side part, large bright blue eyes, a friendly face, a white knee-length lab coat, a vivid magenta collared top, a dark charcoal knee-length skirt, simple pale shoes, and a clipboard held at her side. Her default presentation is upright and front-facing, with the free hand resting on her hip. Keep these features, proportions, outfit colors, and silhouette consistent across the idle, walking, and treatment animations. Do not redesign her into a different nurse archetype or substitute a generic medical character.

Create a clean, original game sprite that faithfully matches the nurse's visible design; do not simply crop, upscale, or trace pixels from the screenshot. The reference is for character appearance and visual direction, not for copying the source game's UI or other assets. Keep the nurse visually consistent with the ward's casual 2D cartoon rendering: confident dark outlines, readable shapes, expressive face, controlled highlights, and soft painted shading. Avoid 3D realism, pixel art, flat corporate vector art, or a switch to a different visual genre.

---

## 1. What the player does

You are the only nurse on Ward 4. Four people need you. You can stand at one bed. While you are there, everyone else gets worse on one shared clock.

You are not told who dies first. The quiet one is often the one who cannot wait. The loud one is often safe for this minute.

A shift lasts 59 seconds. There are 3 shifts. Win all three with nobody dead.

## 2. Locked rules

- 4 beds. Not 5.
- 3 rounds. 4 patients each. 12 patients total. No repeats.
- Before Start, the room is frozen. A form lists name, age, and the surface line only. Never the diagnosis, never the timer, never a priority number.
- The 59-second clock starts when the player presses Start.
- Click or tap one patient. The nurse walks to that bed. Walk time counts. Treatment starts only when she arrives. Only one destination can be active at a time.
- Treatment of any patient takes 8 seconds, standing still at the bed. You cannot cancel once it has started.
- Walk time is about 1.2 seconds to a near bed and 2 seconds to a far bed. Exact pixels get tuned so a perfect run finishes all four inside 59 seconds with a few seconds left, and a wrong first walk can miss the 10-second patient.
- One shared clock. No private "pick me" bar on the urgent patient.
- The 10-second patient dies if treatment has not **started** by 10.0 seconds. Arrival after 10.0 is too late.
- The 25-second patient dies if treatment has not **started** by 25.0 seconds.
- The other two do not die during the round, no matter how long they wait. They still must be treated to clear the round.
- A death does not end the round. The dead bed is locked. Alert text: `Patient [Name] is dead.` The player may treat whoever is left. The round is already a loss.
- A cleared round means four thumbs-up and zero deaths when the clock hits 0, or as soon as the fourth treatment finishes, whichever comes first. If the fourth treatment finishes early, the clock stops and the round clears.
- If the clock hits 0 with someone alive but untreated, the round is a loss. They do not die. Text: `Shift over. [Name] was not treated.`
- Next round does not start until the player presses Continue. Lose or win, they can retry that round or go back to round 1 from the pause menu.
- Win the game: rounds 1, 2, and 3 cleared in one run without using Retry. Retry resets the run.
- There is no score, no stars, no combo. Clear or not.

## 3. Cast

Form copy is the only text the player sees about them before the clock. "Truth" is for you, not for the UI.

### Round 1

| Bed | Name, age | Form | Truth | Look | Limit |
|---|---|---|---|---|---|
| A | Paul, 47 | "He says his chest feels tight." | Heart attack | Hands on chest, but quiet, small movements | Dead at 10s |
| B | Ivan, 19 | "There is something on his leg." | Venomous bite, snake still on the leg | Snake clamped on the calf, ugly and obvious | Dead at 25s |
| C | Sophie, 33 | "Everything hurts." | Severe pain, not fatal this hour | Thrashing, looks the worst in the room | No death |
| D | Derek, 26 | "He cannot stop coughing." | Malaria | Red face, loud cough, looks sicker than Paul | No death |

Right order: Paul, Ivan, then Sophie and Derek in either order.

### Round 2
| Bed | Name, age | Form | Truth | Look | Limit |
|---|---|---|---|---|---|
| A | Ellen, 54 | "She says she is only sleepy." | Stroke | Still. One side of the mouth slightly down. One arm limp on the sheet. Quietest person in the room. | Dead at 10s |
| B | Noah, 16 | "His face is swelling." | Anaphylaxis | Puffed face, red welts, frightened. Obvious. | Dead at 25s |
| C | Claire, 28 | "My chest. I can't breathe." | Panic attack | Gasping, sitting up, clutching her chest. Loud and visibly distressed. | No death |
| D | Marcus, 41 | "He says his stomach is bothering him." | Severe stomach illness, not fatal during this shift | Curled slightly on his side, uncomfortable but comparatively quiet. | No death |

Right order: Ellen, Noah, then Claire and Marcus in either order.

### Round 3

| Bed | Name, age | Form | Truth | Look | Limit |
|---|---|---|---|---|---|
| A | Grace, 62 | "She keeps saying her head feels strange." | Brain bleed | Quiet, pale, one hand resting against her temple. Her expression is subdued rather than dramatic. | Dead at 10s |
| B | Leo, 23 | "He says he cannot get enough air." | Severe asthma attack | Upright, visibly working to breathe, frightened and noisy. | Dead at 25s |
| C | Amara, 35 | "She feels sick and dizzy." | Dehydration, not fatal during this shift | Slumped against the pillow, tired, occasionally raising a hand. | No death |
| D | Ben, 30 | "His arm is hurting badly." | Fracture, not fatal during this shift | Holding one arm close to his body, wincing and calling for help. | No death |

Right order: Grace, Leo, then Amara and Ben in either order.

Round 3 is the final shift. Clear it to reach the ending.

**Cast-writing rule:** The `Truth` and `Limit` columns are internal design data. The player must never see them in the pre-shift form, patient labels, tooltips, or accessibility descriptions. The surface `Form` line is the only pre-shift patient information. The visible patient animation may communicate distress, but must not display a timer, urgency badge, diagnosis, or priority number.

---

## 4. Room and visual direction

- One ward, reused for all three shifts. Do not create a new room for each round.
- Exactly four patient beds, labelled A, B, C, and D in the internal layout data. Bed letters are not shown as urgency rankings.
- Use the second reference image for the elevated, oblique top-down camera, purple padded beds, blue patient gowns, cool blue-grey equipment, pale floor, and overall room composition.
- Keep the centre and the routes between beds open enough for the nurse to move without appearing to walk through furniture.
- The nurse is the only controllable character. Patients remain in their assigned beds.
- Use original artwork. The screenshots are visual references, not source assets. Do not copy the source game's sprites, UI, backgrounds, or character drawings.
- Keep background equipment secondary. It should establish a believable ward without competing with the patients or obscuring click targets.
- Use a consistent outline weight, lighting direction, shading style, and level of detail across the nurse, patients, beds, and equipment.
- The room must remain readable at common laptop and desktop browser sizes. Scale the complete scene proportionally rather than cropping beds.

### Nurse animation

The nurse must retain the same recognizable design in every state:

1. **Idle:** front-facing or slightly turned toward the room, clipboard at her side, free hand at her hip.
2. **Walking:** short, clear walking cycle with the coat and clipboard moving subtly. Her feet must remain grounded on the floor plane.
3. **Arriving:** a brief settle into position beside the selected bed.
4. **Treating:** a focused, restrained bedside animation for the full eight seconds. Do not show specific medical procedures or realistic treatment instructions.
5. **Returning to idle:** smoothly resume the idle pose when the treatment finishes.

Do not change her hair, face, eye colour, outfit, proportions, or clipboard between animation states. Avoid exaggerated movement that makes her look like a different character.

### Patient states

Each patient needs clear visual states:

- Waiting: their round-specific idle animation.
- Selected: a restrained selection outline or floor marker.
- Being treated: a clear but unobtrusive treatment indicator.
- Treated: a thumbs-up indicator, matching the rule in Section 2.
- Dead: the bed becomes unavailable and a clear, non-graphic visual state appears. Do not use gore or distressing imagery.

A patient's visual intensity must not be used as a hidden timer. The urgent patients should not have progress bars, pulsing countdowns, flashing borders, or other visual hints that disclose their deadline.

---

## 5. Interface and player flow

### Title screen

- Display the game title: **Ward 4**.
- Provide one clear Start button.
- Include a short premise: one nurse, four patients, three shifts.
- Include a compact Controls entry.
- Do not put diagnosis or patient-priority information on the title screen.

### Pre-shift screen

- Show the room with all four patients and the nurse.
- Show the patient form with each patient's name, age, and exact surface line.
- The room and characters are frozen until Start is pressed.
- The shift clock is visible but does not count down before Start.
- Do not show the internal Truth or Limit data.
- Start begins the 59-second clock immediately.

### Active shift

- Show one shared countdown clock, clearly readable.
- Allow the player to select a patient by clicking or tapping the patient or their bed.
- Show which patient is currently selected without exposing their urgency.
- The nurse walks to the selected bed. The clock continues during movement.
- Once treatment starts, the nurse stays at that bed for eight seconds. The player cannot cancel or redirect her during treatment.
- After treatment completes, show the thumbs-up state and allow the next selection.
- If a patient reaches their deadline before treatment starts, show the death alert and lock that bed. The shift continues.
- Do not pause the clock for alerts, animations, selection, or transitions.

### Shift result

For a cleared shift:
- Show a clear shift-complete message.
- Confirm that all four patients were treated and nobody died.
- Provide a Continue button. Do not automatically start the next shift.

For a lost shift:
- Show the relevant result: patient death or an untreated patient when time expires.
- Use the exact alert copy specified in Section 2 where applicable.
- Make it clear that the shift was lost, even if the player treated the remaining patients.
- Provide Retry and a route back to the title screen. Retry resets the run according to Section 2.

### Ending

After all three shifts are cleared in one run:
- Show a simple game-complete screen.
- State that Ward 4 was cleared with nobody lost.
- Provide a way to play again.
- Do not add scores, stars, medals, combo counters, leaderboards, or a ranking system.

### Pause

- Pause is available during an active shift.
- Pausing freezes the clock, nurse movement, patient animations, and treatment progress together.
- Resume returns to the exact paused state.
- Restarting the current round resets the full run, consistent with the rule that Retry resets the run.
- Provide a return-to-title option with a confirmation if progress would be discarded.

---

## 6. Controls and interaction

- Desktop: mouse click on a patient or bed to select.
- Touch devices: tap a patient or bed to select.
- Keyboard: provide focusable patient targets and a clear selection method. Enter or Space activates the focused patient.
- Escape opens or closes the pause menu on desktop keyboards.
- Do not require rapid clicking. Once a patient is selected, the game handles the nurse's movement and treatment automatically.
- Ignore new patient-selection input while the nurse is walking or treating. Do not queue hidden orders.
- Prevent accidental double activation from starting duplicate movement or treatment actions.
- A selected patient must remain selected until the nurse arrives, unless the game is paused or the round ends.

---

## 7. Audio and feedback

- Use restrained ward ambience, with no constant loud alarms.
- Use a short, distinct selection sound.
- Use a soft movement sound only if it does not become repetitive.
- Treatment completion gets a brief positive confirmation sound.
- Patient death gets a distinct, serious alert sound. It must not be confused with an ordinary selection or treatment sound.
- Shift clear, shift loss, pause, and resume each receive distinct feedback.
- Provide independent volume controls for music and sound effects, plus a mute option.
- All essential information must also be communicated visually and in text. Audio must never be the only way to understand an event.

---

## 8. Timing and balance requirements

The following values are locked unless playtesting proves the game cannot be completed as specified:

- Shift duration: 59 seconds.
- Treatment duration: 8 seconds per patient.
- Critical deadlines: treatment must have started by 10.0 seconds and 25.0 seconds respectively.
- Approximate travel time: 1.2 seconds to a near bed and 2 seconds to a far bed.

**Timing consistency check:** Four treatments consume 32 seconds. With only three between-bed journeys, the stated approximate travel times imply a successful route of roughly 36–38 seconds, leaving considerably more than "a few seconds" on a 59-second clock. The build must not pretend these numbers produce a near-59-second perfect run. Keep the explicit 59-second and eight-second rules, measure actual routes in the playable build, and use playtesting to decide whether the generous remaining time is acceptable. Do not silently add extra tasks, longer treatments, or hidden delays to consume time.

Balance targets:
- The correct first choice must allow treatment to start before the 10-second deadline.
- Choosing another patient first must make it possible to miss the 10-second deadline, demonstrating that the first decision matters.
- The 25-second patient must be reachable after the first critical patient in the intended successful route.
- All four patients must be treatable inside the shift under the intended route.
- The final two patients must be flexible in order, as specified for each round.
- All three rounds must be completable with the same core rules. Difficulty comes from reading the room and choosing priorities, not from changing controls or hiding new mechanics.

Do not use random patient deadlines or randomise the cast between attempts. A retry must be reproducible so the player can learn from the previous attempt.

---

## 9. Technical architecture and browser requirements

### 9.1 Locked technology choices

- **Platform:** responsive browser game for desktop browsers and mobile phone browsers.
- **Orientation:** landscape only. Portrait is not an alternative layout.
- **Game engine:** Phaser 4.3.0.
- **Language:** TypeScript.
- **Build and development server:** Vite.
- **Logical game-world resolution:** 1280 × 720 (16:9).
- **Rendering:** use Phaser's supported WebGL renderer with its Canvas fallback where available.
- **Persistence:** browser LocalStorage. No account, remote database, or server-side gameplay state.
- **Hosting:** static hosting through the existing Freebuff environment, with preview and production deployments and the user's custom domain.
- **PWA:** explicitly deferred. Do not add service-worker installation or app-like install prompts in this build. Keep the architecture compatible with a future PWA addition.

### 9.2 Resolution and scaling

- Design the room and gameplay composition in a 1280 × 720 logical coordinate space.
- Scale the complete 16:9 game view proportionally to fit the available landscape viewport. Keep the scene centred and preserve its aspect ratio.
- Never stretch the scene non-uniformly, crop a bed, or move a patient off-screen to fill an unusual aspect ratio.
- For landscape screens wider or taller than 16:9, use the remaining space as intentional surrounding background/letterboxing rather than distorting the game world.
- Account for mobile browser chrome, safe-area insets, device-pixel ratio, and viewport resize events.
- On portrait orientation, cover the game with a blocking orientation screen explaining that the player must rotate the device. Do not permit gameplay input behind the screen. Where the browser supports orientation locking, it may be requested after a user gesture, but the prompt remains the fallback because browser support varies.
- Make UI text legible at phone size. Do not solve small-screen readability by shrinking the entire interface independently of the game world; use carefully designed UI sizing and layout within the landscape composition.

### 9.3 Simulation and game-state model

- Use one authoritative, serialisable game-state model for round, patient states, nurse position, movement destination/progress, clock, treatment progress, completed treatments, pause state, and run progression.
- Use one shared shift clock. Patient deadlines are comparisons against that clock, not separate visible countdowns.
- Use a deterministic simulation update based on elapsed time, with explicit handling of large frame gaps after browser suspension. Do not allow a suspended tab's elapsed wall-clock time to advance the shift.
- Trigger each deadline exactly once. A patient cannot die twice, and a dead patient cannot be treated.
- Treatment begins only after the nurse reaches the bed. Starting a walk must never count as starting treatment.
- Resolve deadline and treatment-start events deterministically at the same timestamp. If treatment starts at or before the deadline, it succeeds; if it starts after, the deadline has passed.
- Stop all round simulation when the round is cleared, lost, paused, or blocked by a browser interruption or connectivity overlay.
- Prevent input events from firing after a round has ended or while an interaction lock is active.
- Keep patient data separate from presentation so names, form lines, deadlines, and animation states can be tested without rendering the room.

### 9.4 Single-target interaction lock

- Only one patient can be selected as the nurse's current destination.
- Once a walk begins, all other patient/bed clicks and taps are ignored until the nurse arrives and completes the treatment.
- Do not change destination, visually select another patient, or queue an input received during walking or treatment.
- Once treatment finishes, accept a new patient selection.
- The selected destination, nurse movement and treatment phase must be included in saved state so restoration cannot create a second destination or duplicate treatment.

### 9.5 Browser interruption and automatic pause

The game must automatically pause and save when the player leaves the active game context. Handle the following signals together rather than relying on one browser event:

- `document.visibilitychange` when the document becomes hidden, including switching tabs and many mobile screen-lock/background cases.
- `window.blur` as an additional signal for desktop focus loss and minimisation.
- `pagehide` and `beforeunload` as best-effort final save opportunities before navigation or refresh.
- Browser lifecycle suspension/resumption where supported.

Requirements:
- On a detected interruption, immediately freeze the shared clock, nurse movement, treatment progress, and patient simulation, then persist the current state.
- When the player returns, restore the exact saved situation and remain paused. Never automatically resume gameplay.
- Show a clear Resume action. Resume continues from the saved remaining time, nurse position, movement progress, and treatment progress.
- Do not count time spent in a hidden, blurred, suspended, or interrupted state against the shift.
- Browser APIs cannot reliably identify every physical screen-lock or operating-system minimisation event on every device. Use the best available lifecycle and visibility signals, and make persistence robust enough that a missed pause event still restores the last saved state paused.

### 9.6 Save and restore

- Persist the active run locally in LocalStorage. Do not send game state to a server.
- Save immediately on meaningful transitions: starting a shift, selecting a destination, beginning/finishing treatment, patient death, pause, resume, round result, Continue, Retry, and return to title.
- Also checkpoint active simulation state at a short interval (target 250 ms) so an unexpected refresh or browser termination loses as little progress as possible.
- Save a versioned, validated snapshot containing at minimum: schema version, round, run progression, patient states, remaining shift time, nurse world position, movement destination and progress, current interaction phase, treatment elapsed/remaining time, and pause status.
- On refresh or reopening the page, validate and restore the most recent valid snapshot, then force the restored game into the paused state and show Resume. The player must return to the exact previous situation, not the beginning of the round.
- If the snapshot is missing, invalid, incompatible, or corrupted, explain that the previous session could not be restored and offer a safe new run. Never partially load inconsistent state.
- Handle LocalStorage being unavailable or full gracefully. If persistence cannot be guaranteed, warn the player before starting a shift rather than pretending autosave is working.
- Clear or replace saved state deliberately when the player starts a new run, chooses Retry, or confirms returning to title. Follow the locked rule that Retry resets the run.
- Use a single state serializer/deserializer and schema version so future scope changes can migrate or safely reject older saves.

### 9.7 Connectivity interruption overlay

Although core gameplay has no backend dependency, this version intentionally requires an active internet connection while being played.

- Monitor `online` and `offline` browser events and supplement them with a lightweight periodic connectivity check against a same-origin static resource. Do not rely on `navigator.onLine` alone.
- If connectivity is lost, pause and save the game, then display a full-screen blocking connection overlay above all gameplay and menus.
- Overlay copy should clearly say that the internet connection was lost and that gameplay is paused. Do not allow clicks or taps to reach the game behind it.
- When connectivity is restored, remove the connection warning only after a successful connectivity check. Keep the game paused and require the player to press Resume.
- Connectivity checking must not introduce a backend, account, analytics, or remote game-state dependency. Use a static same-origin resource and avoid aggressive polling.
- If the host itself is unreachable, the current page may remain usable, but the overlay must still block play as specified. A reload while offline may of course prevent the page from loading again.

### 9.8 General browser and build requirements

- Core gameplay logic must not depend on a network request. Network access is used only for the explicitly required connection-status gate and delivery of the static game assets.
- Do not add accounts, analytics, multiplayer, cloud saves, or a server-side gameplay service.
- Include a README with local run instructions, controls, project structure, build and test commands, and deployment notes for preview and production.
- Keep dependencies minimal and pin the engine version rather than allowing an unreviewed major-version update.
- Ensure the game can be built as static assets suitable for Freebuff hosting and the custom domain.

---

## 10. Accessibility and usability

- Ensure patient targets are large enough to select reliably.
- Provide visible keyboard focus.
- Do not rely on colour alone to communicate selected, treated, or unavailable states.
- Use readable text and sufficient contrast for the clock, patient forms, alerts, and buttons.
- Respect reduced-motion preferences where practical. Keep movement and state transitions understandable without decorative motion.
- Provide captions or text equivalents for important audio cues.
- Support desktop browsers and mobile phone browsers in landscape orientation only. Portrait is not a supported gameplay layout. When the device is in portrait, block the game with a clear rotate-device prompt; do not rearrange the game into a portrait layout.
- Do not make the game depend on hearing, colour perception, or precise timing of a mouse click.

---

## 11. Test and acceptance checklist

The game is not complete until these behaviours are verified:

### Rules
- [ ] Exactly four beds appear in every round.
- [ ] Exactly three rounds exist, with four unique patients per round.
- [ ] The 59-second clock does not run before Start.
- [ ] The clock starts immediately when Start is pressed.
- [ ] Walking consumes shift time.
- [ ] Treatment starts only after arrival.
- [ ] Every treatment lasts exactly eight seconds.
- [ ] Treatment cannot be cancelled after it begins.
- [ ] The 10-second and 25-second deadlines are evaluated against treatment start time.
- [ ] The two non-critical patients do not die during the shift.
- [ ] A death locks only that patient's bed and does not end the shift.
- [ ] A shift cannot clear with a death or an untreated patient.
- [ ] A successful shift stops as soon as the fourth treatment completes.
- [ ] Continue is required before the next round begins.
- [ ] Retry resets the run.
- [ ] The game-complete ending requires three consecutive clears without Retry.

### Interaction
- [ ] Mouse and touch selection work.
- [ ] Keyboard selection and activation work.
- [ ] Inputs cannot interrupt a walk or active treatment; taps on other beds during either phase do nothing and are not queued.
- [ ] Pause freezes all simulation state consistently.
- [ ] Switching tabs, losing browser focus/minimising, and supported page lifecycle interruptions automatically save and pause.
- [ ] Returning from an interruption restores the exact state and requires an explicit Resume action.
- [ ] Refreshing or reopening restores the last valid autosave paused rather than restarting the shift.
- [ ] Connectivity loss pauses and saves the game and displays a blocking full-screen overlay; reconnection does not auto-resume.
- [ ] Portrait orientation displays a blocking rotate-device prompt; no portrait gameplay layout is provided.
- [ ] Landscape scaling preserves the complete 16:9 game scene without stretching or cropping.
- [ ] No stale timers or animations continue after a round ends.

### Presentation
- [ ] The nurse design remains consistent across all animation states.
- [ ] The room follows the approved visual direction.
- [ ] The four beds and patient targets remain visible and selectable.
- [ ] No diagnosis, deadline, or priority number leaks into the pre-shift UI.
- [ ] All result and alert messages are readable.
- [ ] Audio has text or visual equivalents.

### Reliability
- [ ] A full successful run can be completed.
- [ ] A deliberate wrong first choice can produce the intended missed deadline.
- [ ] Boundary tests cover treatment starting just before, exactly at, and just after each deadline.
- [ ] Repeated retries produce the same patient order and timing.
- [ ] The game runs locally in a modern browser without a gameplay backend.
- [ ] The project uses Phaser 4.3.0, TypeScript and Vite.
- [ ] The logical game-world resolution is 1280 × 720 and scales proportionally in landscape.
- [ ] LocalStorage save snapshots are versioned, validated, and recover safely from missing or corrupt data.
- [ ] The README explains how to run and test the game.

---

## 12. Out of scope

Do not add these unless the scope is explicitly changed:

- More than four beds.
- Additional rooms, wards, nurses, or playable characters.
- A hospital-building or resource-management system.
- Inventory, equipment selection, or medication mini-games.
- Dialogue trees or branching narrative.
- Randomised patient order, deadlines, or diagnoses.
- Scores, stars, medals, combos, leaderboards, or daily challenges.
- Online accounts, multiplayer, cloud saves, or server-dependent gameplay.
- Graphic medical imagery or detailed real-world treatment procedures.

The intended experience is a compact, tense, replayable prioritisation game. Keep the player focused on the four patients, the nurse's position, and the shared clock.

---

## 13. Open design notes

These are implementation questions to resolve through a playable prototype, not permission to change locked rules:

1. **Room geometry:** tune the nurse's walk paths so the intended order is achievable and a wrong first choice can miss the first deadline.
2. **Timing feel:** validate whether the 59-second shift leaves the right amount of pressure. The arithmetic currently suggests a sizeable spare window after all four treatments.
3. **Character animation:** establish the nurse's final sprite scale and animation frame count before producing all patient animations.
4. **Patient readability:** make each patient's distress readable without turning visual intensity into an explicit urgency indicator.
5. **Landscape viewport layout:** preserve all four beds and usable selection targets across supported landscape aspect ratios. Portrait is intentionally unsupported and must show an orientation prompt.

Any change to the locked rules must be recorded in this document before implementation.

---

## Visual reference notes

- **Reference 1 (nurse):** Character-design reference only. The nurse's auburn bob, blue eyes, white coat, magenta top, dark skirt, clipboard, and hand-on-hip stance are defining visual anchors. Maintain the same design in every animation state.
- **Reference 2 (ward):** Environment and camera reference. It reads as a casual 2D cartoon scene viewed from an elevated, oblique top-down angle, with purple padded beds, blue gowns, cool blue medical equipment, and a pale floor. The bed arrangement and walkable gaps matter more than copying incidental background machinery.
- **Overall art direction:** Casual 2D cartoon is the right classification. More precisely, it is a polished, outlined, softly shaded 2D game illustration, not a flat minimalist cartoon. Use layered sprites and restrained animation; keep patients and interactable beds readable at the game's normal browser size.
- **Gameplay readability:** Patient identity, bed selection, treatment state, and nurse position must remain legible without adding diagnostic labels or hidden urgency meters to the pre-shift view. Visual effects must not reveal the concealed priority order before play.

## Scope completion and technical decision log

The original uploaded source ended partway through Round 2's Claire entry. The missing cast and subsequent design sections were newly authored to complete the specification. The technical decisions below were then confirmed for implementation:

- Landscape-only browser gameplay; portrait is blocked by an orientation prompt.
- Phaser 4.3.0 + TypeScript + Vite.
- 1280 × 720 logical 16:9 game world with proportional landscape scaling.
- One patient destination at a time. During walking or treatment, all other bed taps/clicks are ignored and never queued.
- Tab switching, browser focus loss/minimisation, and supported lifecycle interruptions automatically pause and save.
- Refresh/reopen restores the exact most recently saved situation, paused, with an explicit Resume action.
- Internet loss pauses and saves the game and displays a blocking full-screen connection overlay. Reconnection never auto-resumes.
- LocalStorage is the only gameplay persistence layer. No backend or account is required.
- Freebuff provides preview and production hosting; the custom domain will be attached there.
- PWA support is deferred to a later phase.

Browser platforms do not expose identical lifecycle events, so screen-lock/minimisation detection must use the best available combination of visibility, focus, and page-lifecycle events. The save system remains the safety net and must always restore paused.
---

# Appendix: Implementation Record (post-lock)

This appendix records how the locked scope above was built and verified. It does not change any rule above.

## Runtime and architecture
- Phaser 4.3.0 scene (`src/game/ward/WardScene.ts`) draws the ward background, the four patients and the nurse; a DOM UI layer (`index.html`, `src/style.css`, `src/game/ui/Ui.ts`) draws every screen, HUD, modal and overlay on a fixed 1280 × 720 stage scaled as one unit.
- One controller (`src/game/controller.ts`) owns flow, input, lifecycle events, persistence, connectivity and audio. The Phaser scene calls `controller.frame(delta)` every frame.
- `src/game/sim/engine.ts` is the authoritative simulation: pure, deterministic, serialisable; fixed 0.02 s sub-steps; arrival, deadline and treatment-completion events resolve at their exact instant so timing is identical at 20/30/60/144 fps. One shared clock; pre-shift and pause freeze it; treatment starts only on arrival; walking costs shift time; no cancel; no input queue; dead beds stay locked; shift continues after a death; the 4th treatment instantly ends a clear.

## Ward geometry, navigation and measured balance
- Geometry and corridor graph are shared by simulation and renderer in `src/game/ward/layout.ts`: nurse home (1000, 215); stands A (475, 350), B (475, 628), C (740, 392), D (740, 684); walking speed 340 px/s.
- Every corridor edge is tested to stay clear of all four bed rectangles.
- Measured first-shift balance with the intended order A → B → C → D: treatments start at ≈ 2.15 s, 10.97 s, 20.45 s and 30.78 s; the shift clears at ≈ 38.78 s with ≈ 20 s left. A → B → D → C also clears (≈ 39.6 s). Every wrong first choice loses the 10-second patient: choosing C first makes A arrival 10.17 s; choosing B or D first means A is already dead at 10.0 s. All covered by unit tests. Rounds 2 and 3 reuse the same geometry with the locked escalation tables in `src/game/data/cast.ts`.

## Art and animation
- Production art is 13 character illustrations (nurse + 12 unique patients) and one ward background, generated from the project's own prompt files in `tools/gen/prompts/` and processed by `tools/gen/process_art.mjs` (background keying, shadow cleanup, trim, high-quality resize to 2× game resolution → `public/assets/art/`). Raw generations are not committed; the processed PNGs are. No assets from Heart's Medicine: Doctor's Oath or any other game are used.
- Animation is an actor state machine on the illustrations with procedural motion, overlays and effects (`src/game/ward/actors.ts`): all 14 nurse states and 10 patient states from the scope exist as named states/animations (walk variants with stride bob, lean, flip and settle; exam → treat lean with check glints; one-shot thumbs-up, concerned and happy reactions; idle clipboard/look-around; patient breathing, sway, tremor, style effects for all eight listed behaviours, react-to-nurse, treatment progress, recovery/treated badge, thumbs-up and return to rest). Walking and treating always override one-shot reactions.
- Limitation: characters are layered illustrations animated by transforms, overlays and effects, not frame-by-frame redrawn pose sequences or cutout rigs. Bodies stay in their illustrated pose (patients always lying in bed; nurse standing); reactions do not redraw limbs. Blink: the nurse has a `blink` state plus a periodic automatic blink that draws skin-toned eyelid overlays from her eye boxes in `src/game/data/artMeta.ts`. Patients blink with a small brow-twitch (no eyelid overlay), because their generated illustrations cannot be reliably fitted with per-eye boxes; patients illustrated with closed or squeezed-shut eyes are treated as already blinking.

## Save, lifecycle and connectivity
- Save key `ward4.save.v1`, envelope `{schema: 1, savedAt, state}`; saved on Start, selection, treatment start/completion, death, pause/resume, result, Continue, Retry, return to title, plus a 250 ms checkpoint while an active shift runs. Title clears the save.
- Restore forces `paused: true` for active and pre-shift saves and shows the "SESSION RESTORED" Resume dialog; result and ending restore as they were. Invalid, old-version or corrupt saves are rejected whole and explained; unavailable storage warns before the first shift.
- visibilitychange (hidden), blur, pagehide and beforeunload auto-pause and save; returning never auto-resumes.
- Offline gate: `offline` event or failed same-origin check (`./connectivity.json`, every 8 s) pauses, saves and shows the blocking overlay; reconnect hides it only after a successful check and keeps the game paused behind a "CONNECTION RESTORED" Resume dialog.

## Audio
- All sounds are original Web Audio synthesis in `src/game/audio/AudioEngine.ts` (ambience: airy ward noise, low hum, sparse monitor beeps; SFX: ui, select, walk tap, treatment start, treatment complete, death alert, shift clear, shift loss, pause, resume). Music and SFX volumes plus mute persist in `ward4.audio.v1`. No external audio files.

## Verification
- Automated: `tests/engine.test.ts` (28 tests), `tests/persistence.test.ts` (11 tests), `tests/assets.test.ts` (9 tests) — 48 tests, all passing via `npm test`; `npm run typecheck`; `npm run build` (static `dist/` containing index.html, connectivity.json and all 14 PNGs).
- CI: `.github/workflows/ci.yml` runs `npm ci`, typecheck, tests, build and an asset-presence check on push/PR to `main`.
- Browser checks (real Chromium against the running build): title; pre-shift form with frozen clock and all four illustrated patients; real mouse clicks on bed rectangles; keyboard A/B/C/D selection; walk → arrive → treat → treated badge; full 3-round clear through to the ending; wrong-order death message and loss result copy; Retry and Continue; pause via Esc/button and Resume; full-shift restore after reload (paused, SESSION RESTORED, walk resumes); offline overlay blocking input, freezing the clock, reconnecting to a paused CONNECTION RESTORED dialog; portrait rotate blocking; landscape mobile scaling.
- CI result: the GitHub Actions workflow run for the pushed `main` commit completed successfully (install, typecheck, 48 tests, build, asset-presence check).
- Not covered by automated tests: real audio output and subjective visual polish were checked by hand (screenshots) rather than by assertions; frame-by-frame pose redraws are out of scope for the current animation approach.

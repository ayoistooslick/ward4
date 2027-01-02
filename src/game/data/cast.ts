/**
 * Ward 4 cast and round data.
 *
 * `form` is the ONLY patient text the player may see before a shift starts.
 * `truth`, `limit` and the visual-motion profile are internal design data and
 * must never be rendered in pre-shift UI, labels, tooltips or accessibility text.
 */

export type BedId = 'A' | 'B' | 'C' | 'D';

export type MotionProfile = {
  /** Breathing amplitude in logical pixels. */
  breatheAmp: number;
  /** Breaths per second. */
  breatheRate: number;
  /** Sideways body sway amplitude in logical pixels. */
  swayAmp: number;
  /** Head-turn/tilt amplitude in degrees. */
  headTilt: number;
  /** Restless shake amplitude in logical pixels (0 = still). */
  shakeAmp: number;
  /** Shake frequency in Hz. */
  shakeRate: number;
  /** Extra prop: what the idle body language should emphasise. */
  style: 'still' | 'quiet' | 'labored' | 'thrash' | 'cough' | 'curl' | 'gasp' | 'wince';
};

export type PatientDef = {
  id: string;
  name: string;
  age: number;
  round: 1 | 2 | 3;
  bed: BedId;
  /** Exact surface line shown on the pre-shift form. */
  form: string;
  /** Internal only. Never show in UI. */
  truth: string;
  /** Internal only. Never show in UI. */
  look: string;
  /** Seconds after shift start by which treatment must have started. null = never dies. */
  limit: 10 | 25 | null;
  /** Art direction notes used to generate the standing... lying illustration. */
  art: string;
  motion: MotionProfile;
};

export const NURSE = {
  id: 'nurse',
  name: 'Nurse',
  art:
    'A friendly confident young adult female nurse, full body standing upright, head to toe, facing the viewer. Short rounded auburn chestnut bob with a side part, large bright blue eyes, warm confident smile. White knee-length lab coat over a vivid magenta collared top, dark charcoal knee-length skirt, simple pale shoes. One hand rests on her hip, the other holds a clipboard at her side.',
};

export const PATIENTS: PatientDef[] = [
  // ── Round 1 ────────────────────────────────────────────────────────────────
  {
    id: 'paul',
    name: 'Paul',
    age: 47,
    round: 1,
    bed: 'A',
    form: 'He says his chest feels tight.',
    truth: 'Heart attack',
    look: 'Hands on chest, but quiet, small movements',
    limit: 10,
    art: 'a 47-year-old male patient, stocky build, short dark greying hair, light stubble, wearing a light blue hospital gown, lying on his back in a purple padded hospital bed with a white pillow, head on the left, body covered to the waist by a soft purple blanket, both hands pressed on his chest, pained furrowed brow and tightly shut eyes, a few small sweat beads',
    motion: { breatheAmp: 1.4, breatheRate: 0.34, swayAmp: 0.4, headTilt: 1.2, shakeAmp: 0.5, shakeRate: 6.5, style: 'quiet' },
  },
  {
    id: 'ivan',
    name: 'Ivan',
    age: 19,
    round: 1,
    bed: 'B',
    form: 'There is something on his leg.',
    truth: 'Venomous bite, snake still on the leg',
    look: 'Snake clamped on the calf, ugly and obvious',
    limit: 25,
    art: 'a lean 19-year-old male patient with messy brown hair, wearing a light blue hospital gown, lying propped on his elbows in a purple padded hospital bed with a white pillow, head on the left, purple blanket pushed to the waist, wide panicked eyes staring at a small green-yellow snake clamped on his bare calf, the leg pulled up in alarm',
    motion: { breatheAmp: 2.0, breatheRate: 0.5, swayAmp: 2.2, headTilt: 3.0, shakeAmp: 1.6, shakeRate: 7.5, style: 'still' },
  },
  {
    id: 'sophie',
    name: 'Sophie',
    age: 33,
    round: 1,
    bed: 'C',
    form: 'Everything hurts.',
    truth: 'Severe pain, not fatal this hour',
    look: 'Thrashing, looks the worst in the room',
    limit: null,
    art: 'a 33-year-old female patient with wavy auburn-brown hair spread over the pillow, wearing a light blue hospital gown, lying in a purple padded hospital bed with a white pillow, head on the left, purple blanket kicked down, body twisted and thrashing, face contorted in severe pain, eyes squeezed shut with tears at the corners, fists clenched',
    motion: { breatheAmp: 3.0, breatheRate: 0.62, swayAmp: 4.2, headTilt: 5.0, shakeAmp: 2.6, shakeRate: 8.5, style: 'thrash' },
  },
  {
    id: 'derek',
    name: 'Derek',
    age: 26,
    round: 1,
    bed: 'D',
    form: 'He cannot stop coughing.',
    truth: 'Malaria',
    look: 'Red face, loud cough, looks sicker than Paul',
    limit: null,
    art: 'a 26-year-old male patient with short black hair and brown skin, wearing a light blue hospital gown, lying in a purple padded hospital bed with a white pillow, head on the left, purple blanket up to his waist, face flushed red with fever and sweat, eyes bleary and half shut, one fist raised to his mouth while coughing',
    motion: { breatheAmp: 2.4, breatheRate: 0.72, swayAmp: 1.6, headTilt: 2.4, shakeAmp: 1.2, shakeRate: 5.2, style: 'cough' },
  },

  // ── Round 2 ────────────────────────────────────────────────────────────────
  {
    id: 'ellen',
    name: 'Ellen',
    age: 54,
    round: 2,
    bed: 'A',
    form: 'She says she is only sleepy.',
    truth: 'Stroke',
    look: 'Still. One side of the mouth slightly down. One arm limp on the sheet. Quietest person in the room.',
    limit: 10,
    art: 'a 54-year-old female patient with a neat silver-grey bob, wearing a light blue hospital gown, lying very still on her back in a purple padded hospital bed with a white pillow, head on the left, purple blanket up to her waist, one side of her mouth slightly drooping, one arm lying limp on the sheet, pale face, heavy half-closed eyes, very peaceful and quiet',
    motion: { breatheAmp: 0.9, breatheRate: 0.26, swayAmp: 0.2, headTilt: 0.6, shakeAmp: 0, shakeRate: 0, style: 'still' },
  },
  {
    id: 'noah',
    name: 'Noah',
    age: 16,
    round: 2,
    bed: 'B',
    form: 'His face is swelling.',
    truth: 'Anaphylaxis',
    look: 'Puffed face, red welts, frightened. Obvious.',
    limit: 25,
    art: 'a 16-year-old male patient with curly sandy blond hair, wearing a light blue hospital gown, lying propped up slightly in a purple padded hospital bed with a white pillow, head on the left, purple blanket to his waist, badly swollen puffed face around the cheeks and lips, red welts and hives on his face and bare arms, frightened wide teary eyes',
    motion: { breatheAmp: 2.2, breatheRate: 0.82, swayAmp: 2.0, headTilt: 2.2, shakeAmp: 2.4, shakeRate: 11, style: 'wince' },
  },
  {
    id: 'claire',
    name: 'Claire',
    age: 28,
    round: 2,
    bed: 'C',
    form: "My chest. I can't breathe.",
    truth: 'Panic attack',
    look: 'Gasping, sitting up, clutching her chest. Loud and visibly distressed.',
    limit: null,
    art: 'a 28-year-old female patient with long straight blonde hair, wearing a light blue hospital gown, sitting up in a purple padded hospital bed with a white pillow behind her, head on the left, purple blanket pooled at her waist, leaning forward gasping for air, both hands clutching her chest, eyes wide with panic, mouth open',
    motion: { breatheAmp: 4.0, breatheRate: 1.05, swayAmp: 2.6, headTilt: 3.2, shakeAmp: 1.4, shakeRate: 9.5, style: 'gasp' },
  },
  {
    id: 'marcus',
    name: 'Marcus',
    age: 41,
    round: 2,
    bed: 'D',
    form: 'He says his stomach is bothering him.',
    truth: 'Severe stomach illness, not fatal during this shift',
    look: 'Curled slightly on his side, uncomfortable but comparatively quiet.',
    limit: null,
    art: 'a 41-year-old male patient with short brown hair and a short beard, wearing a light blue hospital gown, curled on his side in a purple padded hospital bed with a white pillow, head on the left, purple blanket over his legs, knees drawn up, both arms hugging his stomach, eyes squeezed shut, grimacing in discomfort',
    motion: { breatheAmp: 1.8, breatheRate: 0.4, swayAmp: 2.4, headTilt: 2.0, shakeAmp: 0.6, shakeRate: 3.0, style: 'curl' },
  },

  // ── Round 3 ────────────────────────────────────────────────────────────────
  {
    id: 'grace',
    name: 'Grace',
    age: 62,
    round: 3,
    bed: 'A',
    form: 'She keeps saying her head feels strange.',
    truth: 'Brain bleed',
    look: 'Quiet, pale, one hand resting against her temple. Her expression is subdued rather than dramatic.',
    limit: 10,
    art: 'a 62-year-old female patient with soft white-grey hair in a loose bun, wearing a light blue hospital gown, lying quietly in a purple padded hospital bed with a white pillow, head on the left, purple blanket to her chest, very pale face, one hand resting weakly against her temple, subdued tired half-closed eyes, calm and still',
    motion: { breatheAmp: 1.0, breatheRate: 0.28, swayAmp: 0.3, headTilt: 1.0, shakeAmp: 0, shakeRate: 0, style: 'still' },
  },
  {
    id: 'leo',
    name: 'Leo',
    age: 23,
    round: 3,
    bed: 'B',
    form: 'He says he cannot get enough air.',
    truth: 'Severe asthma attack',
    look: 'Upright, visibly working to breathe, frightened and noisy.',
    limit: 25,
    art: 'a 23-year-old male patient with short sandy brown hair, wearing a light blue hospital gown, sitting upright in a purple padded hospital bed with a white pillow behind him, head on the left, purple blanket at his waist, shoulders hunched and raised, mouth open gasping hard, one hand clutching his throat, eyes wide and frightened, sweating',
    motion: { breatheAmp: 3.4, breatheRate: 0.95, swayAmp: 1.8, headTilt: 3.4, shakeAmp: 1.2, shakeRate: 8.0, style: 'gasp' },
  },
  {
    id: 'amara',
    name: 'Amara',
    age: 35,
    round: 3,
    bed: 'C',
    form: 'She feels sick and dizzy.',
    truth: 'Dehydration, not fatal during this shift',
    look: 'Slumped against the pillow, tired, occasionally raising a hand.',
    limit: null,
    art: 'a 35-year-old female patient with dark brown skin and long black braids, wearing a light blue hospital gown, slumped sideways against the pillow in a purple padded hospital bed, head on the left, purple blanket to her waist, tired dizzy half-closed eyes, one arm raised limply as if asking for help',
    motion: { breatheAmp: 2.0, breatheRate: 0.36, swayAmp: 1.8, headTilt: 4.2, shakeAmp: 0.4, shakeRate: 2.2, style: 'quiet' },
  },
  {
    id: 'ben',
    name: 'Ben',
    age: 30,
    round: 3,
    bed: 'D',
    form: 'His arm is hurting badly.',
    truth: 'Fracture, not fatal during this shift',
    look: 'Holding one arm close to his body, wincing and calling for help.',
    limit: null,
    art: 'a 30-year-old male patient with short light-brown hair, wearing a light blue hospital gown, lying slightly turned in a purple padded hospital bed with a white pillow, head on the left, purple blanket to his waist, holding one forearm against his chest with the other hand, face wincing in pain, mouth open calling for help, brow tight',
    motion: { breatheAmp: 1.8, breatheRate: 0.46, swayAmp: 1.6, headTilt: 2.6, shakeAmp: 1.0, shakeRate: 4.4, style: 'wince' },
  },
];

export const ROUNDS: Record<1 | 2 | 3, PatientDef[]> = {
  1: PATIENTS.filter((p) => p.round === 1),
  2: PATIENTS.filter((p) => p.round === 2),
  3: PATIENTS.filter((p) => p.round === 3),
};

const BY_ID = new Map(PATIENTS.map((p) => [p.id, p]));

export function getPatient(id: string): PatientDef {
  const p = BY_ID.get(id);
  if (!p) throw new Error(`Unknown patient ${id}`);
  return p;
}

export const ALL_ROUNDS: Array<1 | 2 | 3> = [1, 2, 3];

/**
 * Ward 4 authoritative simulation.
 *
 * Pure, deterministic, serialisable state. No Phaser, DOM or storage access.
 * One shared shift clock drives walking, treatment and patient deadlines.
 * All times are in seconds from the start of the current shift.
 */

import { getPatient, ROUNDS, type BedId, type PatientDef } from '../data/cast.ts';
import { findPath, HOME, pointAlong, polylineLength, SPEED, STANDS, type NavNode, type Point } from '../ward/layout.ts';

export const SHIFT_DURATION = 59;
export const TREATMENT_DURATION = 8;
export const EARLY_DEADLINE = 10;
export const LATE_DEADLINE = 25;

/** Simulation sub-step. Keeps results consistent across frame rates. */
const MAX_STEP = 0.02;
const EPS = 1e-9;

export type GamePhase = 'title' | 'preshift' | 'active' | 'result' | 'ending';
export type PatientStatus = 'waiting' | 'treating' | 'treated' | 'dead';
export type Interaction = 'idle' | 'walking' | 'treating';
export type NurseFacing = 'left' | 'right';
export type RunRound = 1 | 2 | 3;

export type PatientState = {
  id: string;
  bed: BedId;
  status: PatientStatus;
  /** Seconds of treatment completed so far. */
  treatmentElapsed: number;
  selected: boolean;
};

export type TravelPlan = {
  /** Polyline from the previous stand point to the destination stand point. */
  points: Point[];
  length: number;
  elapsed: number;
  duration: number;
};

export type ShiftResult = {
  outcome: 'clear' | 'loss';
  deaths: string[];
  untreated: string[];
  messages: string[];
};

export type ShiftState = {
  round: RunRound;
  elapsed: number;
  timeLeft: number;
  patients: PatientState[];
  interaction: Interaction;
  destinationBed: BedId | null;
  travel: TravelPlan | null;
  nurse: { x: number; y: number; facing: NurseFacing; at: BedId | 'home' };
  deaths: string[];
  alert: string | null;
  result: ShiftResult | null;
};

export type GameState = {
  schema: 1;
  phase: GamePhase;
  round: RunRound;
  /** Consecutive rounds cleared in the current run (0..3). */
  clearedRounds: number;
  runId: number;
  shift: ShiftState | null;
  paused: boolean;
  /** Most recent in-play alert (death text). Cleared on Continue / Retry. */
  alert: string | null;
};

export type GameEvent =
  | { type: 'select'; bed: BedId; patientId: string }
  | { type: 'arrive'; bed: BedId; patientId: string }
  | { type: 'treatStart'; bed: BedId; patientId: string }
  | { type: 'treatDone'; bed: BedId; patientId: string }
  | { type: 'death'; bed: BedId; patientId: string; text: string }
  | { type: 'shiftClear'; round: RunRound }
  | { type: 'shiftLoss'; round: RunRound; deaths: string[]; untreated: string[] }
  | { type: 'timeout'; bed: BedId; patientId: string; text: string };

export function nurseStartPoint(): Point {
  return { ...HOME };
}

function roundPatients(round: RunRound): PatientDef[] {
  return ROUNDS[round];
}

export function createShift(round: RunRound): ShiftState {
  return {
    round,
    elapsed: 0,
    timeLeft: SHIFT_DURATION,
    patients: roundPatients(round).map((def) => ({
      id: def.id,
      bed: def.bed,
      status: 'waiting',
      treatmentElapsed: 0,
      selected: false,
    })),
    interaction: 'idle',
    destinationBed: null,
    travel: null,
    nurse: { x: HOME.x, y: HOME.y, facing: 'left', at: 'home' },
    deaths: [],
    alert: null,
    result: null,
  };
}

export function newGame(): GameState {
  return {
    schema: 1,
    phase: 'title',
    round: 1,
    clearedRounds: 0,
    runId: 0,
    shift: null,
    paused: false,
    alert: null,
  };
}

/** Start a fresh run at round 1, pre-shift (frozen). */
export function startRun(previous?: GameState | null): GameState {
  return {
    schema: 1,
    phase: 'preshift',
    round: 1,
    clearedRounds: 0,
    runId: (previous?.runId ?? 0) + 1,
    shift: createShift(1),
    paused: false,
    alert: null,
  };
}

/** Leave a finished/active run and show the title screen. */
export function toTitle(previous?: GameState | null): GameState {
  return {
    ...newGame(),
    runId: previous?.runId ?? 0,
  };
}

/** Start the 59-second clock. Only valid from the pre-shift screen. */
export function beginShift(state: GameState): boolean {
  if (state.phase !== 'preshift' || !state.shift) return false;
  if (!state.shift.patients.every((p) => p.status === 'waiting')) return false;
  state.phase = 'active';
  state.paused = false;
  state.alert = null;
  state.shift.alert = null;
  return true;
}

export function setPaused(state: GameState, paused: boolean): void {
  if (state.phase === 'active' || state.phase === 'preshift') state.paused = paused;
}

function buildTravel(from: Point, fromNode: NavNode, toBed: BedId): TravelPlan {
  const points = findPath(fromNode, toBed);
  // Start exactly at the nurse's current position so there is no hop.
  points[0] = { x: from.x, y: from.y };
  const length = polylineLength(points);
  return { points, length, elapsed: 0, duration: length / SPEED };
}

/**
 * Select a patient/bed. Ignored while paused, before start, after the round
 * ends, or while the nurse is already walking or treating.
 */
export function selectBed(state: GameState, bed: BedId): GameEvent[] {
  if (state.phase !== 'active' || state.paused || !state.shift) return [];
  const shift = state.shift;
  if (shift.interaction !== 'idle' || shift.result) return [];
  const patient = shift.patients.find((p) => p.bed === bed);
  if (!patient || patient.status !== 'waiting') return [];

  const fromNode: NavNode = shift.nurse.at === 'home' ? 'H' : shift.nurse.at;
  // Snap the nurse to a nav node position for the start of the plan.
  const fromPoint = shift.nurse.at === 'home' ? HOME : STANDS[shift.nurse.at];
  const travel = buildTravel(fromPoint, fromNode, bed);
  const first = travel.points[1] ?? STANDS[bed];
  shift.nurse.x = fromPoint.x;
  shift.nurse.y = fromPoint.y;
  shift.nurse.facing = first.x < fromPoint.x ? 'left' : 'right';
  shift.travel = travel;
  shift.interaction = 'walking';
  shift.destinationBed = bed;
  shift.patients.forEach((p) => (p.selected = p.bed === bed));
  return [{ type: 'select', bed, patientId: patient.id }];
}

function finishShift(state: GameState, events: GameEvent[]): void {
  const shift = state.shift!;
  const deaths = shift.patients.filter((p) => p.status === 'dead').map((p) => p.id);
  const untreated = shift.patients.filter((p) => p.status === 'waiting' || p.status === 'treating');
  const messages: string[] = [];
  for (const id of deaths) messages.push(`Patient ${getPatient(id).name} is dead.`);
  for (const p of untreated) messages.push(`Shift over. ${getPatient(p.id).name} was not treated.`);
  const outcome: 'clear' | 'loss' = deaths.length === 0 && untreated.length === 0 ? 'clear' : 'loss';

  shift.interaction = 'idle';
  shift.travel = null;
  shift.destinationBed = null;
  shift.patients.forEach((p) => (p.selected = false));
  shift.result = { outcome, deaths, untreated: untreated.map((p) => p.id), messages };

  state.phase = 'result';
  state.paused = false;
  if (outcome === 'clear') {
    state.clearedRounds = shift.round;
    events.push({ type: 'shiftClear', round: shift.round });
  } else {
    events.push({ type: 'shiftLoss', round: shift.round, deaths, untreated: untreated.map((p) => p.id) });
  }
}

/** One fixed simulation step. Returns false when the step ends in a wait-for-input boundary (treatment finished or result) and any leftover time must be dropped. */
function advance(state: GameState, step: number, events: GameEvent[]): boolean {
  const shift = state.shift!;
  const stepStart = shift.elapsed;
  shift.elapsed = stepStart + step;
  shift.timeLeft = Math.max(0, SHIFT_DURATION - shift.elapsed);

  // 1. Walking: advance along the corridor path and detect the exact arrival
  //    time inside this step (not just the step end, so deadline boundaries are
  //    resolved precisely at any frame rate).
  let arrived = false;
  let arrivalTime = Infinity;
  let arrivedBed: BedId | null = null;
  if (shift.interaction === 'walking' && shift.travel) {
    const travel = shift.travel;
    const remainingBefore = Math.max(0, travel.duration - travel.elapsed);
    travel.elapsed += step;
    const pos = pointAlong(travel.points, Math.min(travel.elapsed, travel.duration) * SPEED);
    if (Math.abs(pos.x - shift.nurse.x) > 0.01) shift.nurse.facing = pos.x < shift.nurse.x ? 'left' : 'right';
    shift.nurse.x = pos.x;
    shift.nurse.y = pos.y;
    if (travel.elapsed >= travel.duration - EPS) {
      arrived = true;
      arrivalTime = stepStart + remainingBefore;
      arrivedBed = shift.destinationBed;
    }
  }

  // 2. Deadlines. Arriving exactly on the deadline is in time; arriving after
  //    it is too late. A patient already being treated is safe.
  for (const p of shift.patients) {
    if (p.status !== 'waiting') continue;
    const def = getPatient(p.id);
    if (def.limit === null || shift.elapsed <= def.limit + EPS) continue;
    if (arrived && p.bed === arrivedBed && arrivalTime <= def.limit + EPS) continue;
    p.status = 'dead';
    p.selected = false;
    shift.deaths.push(p.id);
    const text = `Patient ${def.name} is dead.`;
    shift.alert = text;
    state.alert = text;
    events.push({ type: 'death', bed: p.bed, patientId: p.id, text });
  }

  // 3. Arrival starts treatment at the exact arrival time if the patient is
  //    still waiting and alive.
  let justStarted = false;
  if (arrived && arrivedBed) {
    const dest = arrivedBed;
    const patient = shift.patients.find((p) => p.bed === dest)!;
    const stand = STANDS[dest];
    shift.nurse.x = stand.x;
    shift.nurse.y = stand.y;
    shift.nurse.at = dest;
    shift.travel = null;
    if (patient.status === 'waiting') {
      patient.status = 'treating';
      patient.selected = false; // selection ends when the nurse arrives
      patient.treatmentElapsed = Math.max(0, shift.elapsed - arrivalTime);
      shift.interaction = 'treating';
      justStarted = true;
      events.push({ type: 'arrive', bed: dest, patientId: patient.id });
      events.push({ type: 'treatStart', bed: dest, patientId: patient.id });
    } else {
      shift.interaction = 'idle';
      shift.destinationBed = null;
      patient.selected = false;
    }
  }

  // 4. Treatment progress. It cannot be cancelled. Completion inside a step
  //    resolves at the exact instant (the unused remainder of the step is
  //    dropped) so clear times are identical at every frame rate.
  if (shift.interaction === 'treating') {
    const dest = shift.destinationBed!;
    const patient = shift.patients.find((p) => p.bed === dest)!;
    if (justStarted) {
      // treatmentElapsed already holds the part of this step after arrival
    } else if (patient.treatmentElapsed + step >= TREATMENT_DURATION - EPS) {
      const offset = Math.max(0, TREATMENT_DURATION - patient.treatmentElapsed);
      shift.elapsed = stepStart + Math.min(offset, step);
      shift.timeLeft = Math.max(0, SHIFT_DURATION - shift.elapsed);
      patient.treatmentElapsed = TREATMENT_DURATION;
    } else {
      patient.treatmentElapsed += step;
    }
    if (patient.treatmentElapsed >= TREATMENT_DURATION - EPS) {
      patient.treatmentElapsed = TREATMENT_DURATION;
      patient.status = 'treated';
      patient.selected = false;
      shift.interaction = 'idle';
      shift.destinationBed = null;
      events.push({ type: 'treatDone', bed: dest, patientId: patient.id });
      // Next input is accepted from this exact instant; drop the rest of the step.
      if (shift.patients.every((p) => p.status === 'treated' || p.status === 'dead')) finishShift(state, events);
      return false;
    }
  }

  // 5. End conditions: all resolved (clear or loss), then clock at zero.
  if (shift.patients.every((p) => p.status === 'treated' || p.status === 'dead')) {
    finishShift(state, events);
    return false;
  }
  if (shift.elapsed >= SHIFT_DURATION - EPS) {
    shift.elapsed = SHIFT_DURATION;
    shift.timeLeft = 0;
    for (const p of shift.patients) {
      if (p.status === 'waiting' || p.status === 'treating') {
        const text = `Shift over. ${getPatient(p.id).name} was not treated.`;
        if (state.alert === null) state.alert = text;
        events.push({ type: 'timeout', bed: p.bed, patientId: p.id, text });
      }
    }
    finishShift(state, events);
    return false;
  }
  return true;
}

/**
 * Advance the simulation by `dt` seconds. Ignored unless a shift is active and
 * not paused. Large dt values are split into fixed sub-steps.
 */
export function updateGame(state: GameState, dt: number): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.phase !== 'active' || state.paused || !state.shift) return events;
  if (!(dt > 0)) return events;
  let remaining = dt;
  while (remaining > EPS && state.phase === 'active') {
    const step = Math.min(remaining, MAX_STEP);
    remaining -= step;
    const keepGoing = advance(state, step, events);
    if (!keepGoing) break;
  }
  return events;
}

/** After a cleared shift: Continue goes to the next pre-shift screen or ending. */
export function continueFromResult(state: GameState): boolean {
  if (state.phase !== 'result' || !state.shift || state.shift.result?.outcome !== 'clear') return false;
  if (state.shift.round === 3) {
    if (state.clearedRounds < 3) return false;
    state.phase = 'ending';
    state.paused = false;
    state.alert = null;
    return true;
  }
  const next = (state.shift.round + 1) as RunRound;
  state.round = next;
  state.shift = createShift(next);
  state.phase = 'preshift';
  state.paused = false;
  state.alert = null;
  return true;
}

/** Retry (or "Restart run") resets the whole run to round 1. */
export function retryRun(state: GameState): GameState {
  return startRun(state);
}

export function selectedPatient(state: GameState): PatientState | null {
  return state.shift?.patients.find((p) => p.selected) ?? null;
}

export function isShiftFrozen(state: GameState): boolean {
  return state.phase === 'preshift' || state.paused;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds - 1e-6));
  return `0:${String(Math.min(59, s)).padStart(2, '0')}`;
}

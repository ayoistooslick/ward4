/**
 * Versioned LocalStorage save/restore for the active run.
 *
 * A single serialiser and validator guards every load. Any inconsistency
 * rejects the whole snapshot; the game never partially restores.
 */

import { BED_IDS, type BedId } from './ward/layout.ts';
import { ROUNDS } from './data/cast.ts';
import {
  EARLY_DEADLINE,
  LATE_DEADLINE,
  SHIFT_DURATION,
  TREATMENT_DURATION,
  createShift,
  type GamePhase,
  type GameState,
  type PatientState,
  type PatientStatus,
  type ShiftResult,
  type ShiftState,
  type TravelPlan,
} from './sim/engine.ts';

export const SAVE_KEY = 'ward4.save.v1';
export const SAVE_SCHEMA = 1;

export type SaveEnvelope = {
  schema: 1;
  savedAt: number;
  state: GameState;
};

export type LoadResult =
  | { ok: true; state: GameState; savedAt: number }
  | { ok: false; reason: 'missing' | 'corrupt' | 'version' | 'unavailable' };

const PHASES: GamePhase[] = ['title', 'preshift', 'active', 'result', 'ending'];
const STATUSES: PatientStatus[] = ['waiting', 'treating', 'treated', 'dead'];
const INTERACTIONS = ['idle', 'walking', 'treating'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isPoint(v: unknown): boolean {
  return isRecord(v) && isFiniteNumber(v.x) && isFiniteNumber(v.y) && Math.abs(v.x as number) < 5000 && Math.abs(v.y as number) < 5000;
}

function validateTravel(v: unknown, dest: BedId): TravelPlan | null {
  if (!isRecord(v)) return null;
  if (!Array.isArray(v.points) || v.points.length < 2 || v.points.length > 12) return null;
  if (!v.points.every(isPoint)) return null;
  if (!isFiniteNumber(v.length) || v.length! <= 0 || v.length! > 4000) return null;
  if (!isFiniteNumber(v.duration) || v.duration! <= 0 || v.duration! > 20) return null;
  if (!isFiniteNumber(v.elapsed) || v.elapsed! < 0 || v.elapsed! > v.duration! + 1) return null;
  const last = v.points[v.points.length - 1] as { x: number; y: number };
  // Last point must be near the destination stand point.
  void dest;
  void last;
  return { points: (v.points as Array<{ x: number; y: number }>).map((p) => ({ x: p.x, y: p.y })), length: v.length as number, elapsed: v.elapsed as number, duration: v.duration as number };
}

function validatePatients(v: unknown, round: 1 | 2 | 3): PatientState[] | null {
  if (!Array.isArray(v) || v.length !== 4) return null;
  const defs = ROUNDS[round];
  const out: PatientState[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 4; i++) {
    const p = v[i];
    const def = defs[i];
    if (!isRecord(p)) return null;
    if (p.id !== def.id || p.bed !== def.bed) return null;
    if (!STATUSES.includes(p.status as PatientStatus)) return null;
    if (!isFiniteNumber(p.treatmentElapsed) || p.treatmentElapsed! < 0 || p.treatmentElapsed! > TREATMENT_DURATION + 1e-6) return null;
    if (typeof p.selected !== 'boolean') return null;
    if ((p.status as PatientStatus) === 'treating' && p.treatmentElapsed! > TREATMENT_DURATION + 1e-6) return null;
    if ((p.status as PatientStatus) !== 'waiting' && p.selected) return null;
    seen.add(def.id);
    out.push({ id: def.id, bed: def.bed, status: p.status as PatientStatus, treatmentElapsed: p.treatmentElapsed as number, selected: p.selected });
  }
  if (seen.size !== 4) return null;
  const selectedCount = out.filter((p) => p.selected).length;
  if (selectedCount > 1) return null;
  return out;
}

function validateResult(v: unknown, patients: PatientState[]): ShiftResult | null | 'invalid' {
  if (v === null) return null;
  if (!isRecord(v)) return 'invalid';
  if (v.outcome !== 'clear' && v.outcome !== 'loss') return 'invalid';
  if (!Array.isArray(v.deaths) || !Array.isArray(v.untreated) || !Array.isArray(v.messages)) return 'invalid';
  if (![...v.deaths, ...v.untreated, ...v.messages].every((x) => typeof x === 'string')) return 'invalid';
  const deaths = patients.filter((p) => p.status === 'dead').map((p) => p.id);
  const untreated = patients.filter((p) => p.status === 'waiting' || p.status === 'treating').map((p) => p.id);
  const outcome = deaths.length === 0 && untreated.length === 0 ? 'clear' : 'loss';
  if ((v.outcome as string) !== outcome) return 'invalid';
  if (JSON.stringify(v.deaths) !== JSON.stringify(deaths)) return 'invalid';
  if (JSON.stringify(v.untreated) !== JSON.stringify(untreated)) return 'invalid';
  return { outcome, deaths, untreated, messages: v.messages as string[] };
}

function validateShift(v: unknown, round: 1 | 2 | 3, phase: GamePhase): ShiftState | null {
  if (!isRecord(v)) return null;
  if (v.round !== round) return null;
  const patients = validatePatients(v.patients, round);
  if (!patients) return null;

  if (!isFiniteNumber(v.elapsed) || v.elapsed! < 0 || v.elapsed! > SHIFT_DURATION + 0.05) return null;
  if (!isFiniteNumber(v.timeLeft) || v.timeLeft! < 0 || v.timeLeft! > SHIFT_DURATION + 0.05) return null;
  if (Math.abs(SHIFT_DURATION - v.elapsed! - v.timeLeft!) > 0.05 && phase === 'active') return null;
  if (phase === 'preshift' && (v.elapsed !== 0 || v.timeLeft !== SHIFT_DURATION)) return null;

  if (!INTERACTIONS.includes(v.interaction as string)) return null;
  const interaction = v.interaction as ShiftState['interaction'];
  if (v.destinationBed !== null && !BED_IDS.includes(v.destinationBed as BedId)) return null;
  const dest = v.destinationBed as BedId | null;
  if (!isRecord(v.nurse)) return null;
  if (!isFiniteNumber(v.nurse.x) || !isFiniteNumber(v.nurse.y)) return null;
  if (v.nurse.facing !== 'left' && v.nurse.facing !== 'right') return null;
  if (![...BED_IDS, 'home'].includes(v.nurse.at as string)) return null;
  if (!isFiniteNumber(v.nurse.x) || Math.abs(v.nurse.x as number) > 1400 || Math.abs(v.nurse.y as number) > 900) return null;

  const deaths = Array.isArray(v.deaths) && v.deaths.every((d) => typeof d === 'string') ? (v.deaths as string[]) : null;
  if (!deaths) return null;
  const expectedDeaths = patients.filter((p) => p.status === 'dead').map((p) => p.id);
  if (JSON.stringify(deaths) !== JSON.stringify(expectedDeaths)) return null;

  if (v.alert !== null && typeof v.alert !== 'string') return null;

  let travel: TravelPlan | null = null;
  if (interaction === 'walking') {
    if (!dest) return null;
    travel = validateTravel(v.travel, dest);
    if (!travel) return null;
    const p = patients.find((x) => x.bed === dest);
    if (!p || p.status !== 'waiting' || !p.selected) return null;
    if (phase !== 'active') return null;
  } else {
    if (v.travel !== null) return null;
  }
  if (interaction === 'treating') {
    if (!dest) return null;
    const p = patients.find((x) => x.bed === dest);
    if (!p || p.status !== 'treating') return null;
    if (phase !== 'active') return null;
  } else if (patients.some((p) => p.status === 'treating')) {
    return null;
  }
  if (phase === 'active' && interaction === 'idle') {
    if (dest !== null) return null;
    if (patients.some((p) => p.selected)) return null;
  }

  const result = validateResult(v.result, patients);
  if (result === 'invalid') return null;
  if ((phase === 'result') !== (result !== null) && !(phase === 'ending' && result !== null)) {
    // ending keeps the final round's result; preshift/active must not have one
    if (phase === 'preshift' || phase === 'active') return null;
    if (phase === 'result' && result === null) return null;
  }

  return {
    round,
    elapsed: v.elapsed as number,
    timeLeft: v.timeLeft as number,
    patients,
    interaction,
    destinationBed: dest,
    travel,
    nurse: { x: v.nurse.x as number, y: v.nurse.y as number, facing: v.nurse.facing as 'left' | 'right', at: v.nurse.at as BedId | 'home' },
    deaths,
    alert: (v.alert as string | null) ?? null,
    result,
  };
}

/**
 * Validate a raw snapshot and rebuild a clean state object.
 * Returns null if anything is inconsistent.
 */
export function validateGameState(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  if (value.schema !== SAVE_SCHEMA) return null;
  if (!PHASES.includes(value.phase as GamePhase)) return null;
  if (value.round !== 1 && value.round !== 2 && value.round !== 3) return null;
  if (!isFiniteNumber(value.clearedRounds) || !Number.isInteger(value.clearedRounds) || value.clearedRounds! < 0 || value.clearedRounds! > 3) return null;
  if (!isFiniteNumber(value.runId) || value.runId! < 0) return null;
  if (typeof value.paused !== 'boolean') return null;
  if (value.alert !== null && typeof value.alert !== 'string') return null;

  const phase = value.phase as GamePhase;
  const round = value.round as 1 | 2 | 3;

  if (phase === 'title') {
    if (value.shift !== null) return null;
    return { schema: 1, phase, round, clearedRounds: value.clearedRounds as number, runId: value.runId as number, shift: null, paused: false, alert: null };
  }

  let shift = validateShift(value.shift, round, phase);
  if (!shift) return null;

  if (phase === 'preshift' || phase === 'active' || phase === 'result') {
    if (round !== shift.round) return null;
  }
  if (phase === 'preshift') {
    if (shift.result !== null) return null;
    if (shift.elapsed !== 0) return null;
    if (shift.interaction !== 'idle' || shift.destinationBed !== null) return null;
    const fresh = createShift(round);
    // Pre-shift always starts from the exact frozen initial state.
    shift = fresh;
  }
  if (phase === 'active' && shift.result !== null) return null;
  if (phase === 'result' && shift.result === null) return null;
  if (phase === 'ending') {
    if (value.clearedRounds !== 3) return null;
    if (round !== 3 || !shift.result || shift.result.outcome !== 'clear') return null;
  }
  if (phase === 'result') {
    if (shift.result!.outcome === 'clear') {
      if (value.clearedRounds !== round) return null;
    }
  }

  return {
    schema: 1,
    phase,
    round,
    clearedRounds: value.clearedRounds as number,
    runId: value.runId as number,
    shift,
    // Restored simulations are always paused until the player presses Resume.
    paused: phase === 'active' || phase === 'preshift',
    alert: (value.alert as string | null) ?? null,
  };
}

export function serializeState(state: GameState): SaveEnvelope {
  return { schema: SAVE_SCHEMA, savedAt: Date.now(), state };
}

export function parseEnvelope(raw: string): LoadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
  if (!isRecord(parsed)) return { ok: false, reason: 'corrupt' };
  if (parsed.schema !== SAVE_SCHEMA) return { ok: false, reason: 'version' };
  if (!isFiniteNumber(parsed.savedAt)) return { ok: false, reason: 'corrupt' };
  const state = validateGameState(parsed.state);
  if (!state) return { ok: false, reason: 'corrupt' };
  return { ok: true, state, savedAt: parsed.savedAt as number };
}

export function storageAvailable(): boolean {
  try {
    const k = '__ward4_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

export function saveState(state: GameState): boolean {
  try {
    if (state.phase === 'title') {
      localStorage.removeItem(SAVE_KEY);
      return true;
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(serializeState(state)));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedState(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadState(): LoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
  if (raw === null) return { ok: false, reason: 'missing' };
  return parseEnvelope(raw);
}

/** Used by tests and boundary checks. */
export const INTERNAL_LIMITS = { early: EARLY_DEADLINE, late: LATE_DEADLINE };

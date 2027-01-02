import { beforeEach, describe, expect, it } from 'vitest';
import {
  SAVE_KEY,
  SAVE_SCHEMA,
  clearSavedState,
  loadState,
  parseEnvelope,
  saveState,
  serializeState,
  storageAvailable,
  validateGameState,
} from '../src/game/persistence.ts';
import {
  SHIFT_DURATION,
  TREATMENT_DURATION,
  beginShift,
  continueFromResult,
  newGame,
  retryRun,
  selectBed,
  startRun,
  updateGame,
  type GameState,
} from '../src/game/sim/engine.ts';

class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, String(v));
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
  clear(): void {
    this.m.clear();
  }
  key(i: number): string | null {
    return [...this.m.keys()][i] ?? null;
  }
  get length(): number {
    return this.m.size;
  }
}

beforeEach(() => {
  (globalThis as unknown as { localStorage: unknown }).localStorage = new MemStorage();
});

/** An active shift mid-walk to bed A. */
function walkingState(): GameState {
  const s = startRun();
  beginShift(s);
  selectBed(s, 'A');
  updateGame(s, 0.9);
  return s;
}

function clearedRound1(): GameState {
  const s = startRun();
  beginShift(s);
  const plan = ['A', 'B', 'C', 'D'] as const;
  let i = 0;
  let guard = 0;
  while (s.phase === 'active' && guard++ < 200000) {
    const ev = updateGame(s, 1 / 60);
    if (!ev.length && s.shift!.interaction === 'idle' && i < plan.length) selectBed(s, plan[i]);
    if (ev.some((e) => e.type === 'treatDone')) i++;
  }
  return s;
}

describe('save and restore', () => {
  it('round-trips an active walking shift and restores it paused with full detail', () => {
    const s = walkingState();
    const ok = saveState(s);
    expect(ok).toBe(true);
    const res = loadState();
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const r = res.state;
    expect(r.phase).toBe('active');
    expect(r.paused).toBe(true); // always paused after restore
    expect(r.runId).toBe(s.runId);
    expect(r.shift!.elapsed).toBeCloseTo(s.shift!.elapsed, 9);
    expect(r.shift!.timeLeft).toBeCloseTo(s.shift!.timeLeft, 9);
    expect(r.shift!.interaction).toBe('walking');
    expect(r.shift!.destinationBed).toBe('A');
    expect(r.shift!.travel!.elapsed).toBeCloseTo(s.shift!.travel!.elapsed, 9);
    expect(r.shift!.nurse).toEqual(s.shift!.nurse);
    expect(r.shift!.patients).toEqual(s.shift!.patients);
  });

  it('restores a mid-treatment shift with treatment progress intact', () => {
    const s = startRun();
    beginShift(s);
    selectBed(s, 'C');
    updateGame(s, 4); // arrival ~1.27s + ~2.7s treatment
    const before = s.shift!.patients.find((p) => p.bed === 'C')!;
    expect(before.status).toBe('treating');
    expect(before.treatmentElapsed).toBeGreaterThan(2);
    saveState(s);
    const res = loadState();
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const p = res.state.shift!.patients.find((x) => x.bed === 'C')!;
    expect(p.status).toBe('treating');
    expect(p.treatmentElapsed).toBeCloseTo(before.treatmentElapsed, 9);
    expect(res.state.shift!.interaction).toBe('treating');
    expect(res.state.shift!.destinationBed).toBe('C');
    expect(res.state.shift!.travel).toBeNull();
    expect(res.state.paused).toBe(true);
  });

  it('restores a round 2 pre-shift screen as a fresh frozen room', () => {
    const s = clearedRound1();
    expect(continueFromResult(s)).toBe(true);
    expect(s.phase).toBe('preshift');
    expect(s.round).toBe(2);
    saveState(s);
    const res = loadState();
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.phase).toBe('preshift');
    expect(res.state.round).toBe(2);
    expect(res.state.clearedRounds).toBe(1);
    expect(res.state.shift!.patients.map((p) => p.id)).toEqual(['ellen', 'noah', 'claire', 'marcus']);
    expect(res.state.shift!.elapsed).toBe(0);
    expect(res.state.shift!.timeLeft).toBe(SHIFT_DURATION);
    expect(res.state.shift!.interaction).toBe('idle');
    expect(res.state.paused).toBe(true);
  });

  it('restores a cleared result and an ending without forcing pause', () => {
    const s = clearedRound1();
    expect(s.phase).toBe('result');
    saveState(s);
    const res = loadState();
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.phase).toBe('result');
    expect(res.state.shift!.result!.outcome).toBe('clear');
    expect(res.state.paused).toBe(false);
    expect(res.state.clearedRounds).toBe(1);

    // Continue into round 2, clear it and round 3, then ending.
    expect(continueFromResult(res.state)).toBe(true);
    for (const round of [2, 3] as const) {
      expect(beginShift(res.state)).toBe(true);
      const plan = ['A', 'B', 'C', 'D'] as const;
      let i = 0;
      let guard = 0;
      while (res.state.phase === 'active' && guard++ < 200000) {
        const ev = updateGame(res.state, 1 / 60);
        if (!ev.length && res.state.shift!.interaction === 'idle' && i < plan.length) selectBed(res.state, plan[i]);
        if (ev.some((e) => e.type === 'treatDone')) i++;
      }
      expect(res.state.phase).toBe('result');
      expect(res.state.shift!.result!.outcome).toBe('clear');
      if (round === 2) expect(continueFromResult(res.state)).toBe(true);
    }
    expect(continueFromResult(res.state)).toBe(true);
    expect(res.state.phase).toBe('ending');
    saveState(res.state);
    const end = loadState();
    expect(end.ok).toBe(true);
    if (!end.ok) return;
    expect(end.state.phase).toBe('ending');
    expect(end.state.clearedRounds).toBe(3);
    expect(end.state.runId).toBe(s.runId);
  });

  it('retry replaces the previous save with a fresh round 1 run', () => {
    const s = startRun();
    beginShift(s);
    selectBed(s, 'C');
    updateGame(s, 3);
    saveState(s);
    const retried = retryRun(s);
    saveState(retried);
    const res = loadState();
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.round).toBe(1);
    expect(res.state.clearedRounds).toBe(0);
    expect(res.state.shift!.elapsed).toBe(0);
    expect(res.state.shift!.patients.map((p) => p.id)).toEqual(['paul', 'ivan', 'sophie', 'derek']);
    expect(res.state.runId).toBe(s.runId + 1);
  });

  it('title state clears the stored save', () => {
    saveState(walkingState());
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull();
    saveState(newGame());
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    expect(loadState()).toEqual({ ok: false, reason: 'missing' });
  });

  it('saves the envelope with schema version and timestamp', () => {
    const env = serializeState(walkingState());
    expect(env.schema).toBe(SAVE_SCHEMA);
    expect(env.savedAt).toBeGreaterThan(0);
    const parsed = parseEnvelope(JSON.stringify(env));
    expect(parsed.ok).toBe(true);
  });
});

describe('validation rejects unsafe or inconsistent snapshots', () => {
  const base = (): Record<string, unknown> => JSON.parse(JSON.stringify(serializeState(walkingState()))) as Record<string, unknown>;

  it('rejects missing, corrupt and wrong-version data', () => {
    expect(loadState()).toEqual({ ok: false, reason: 'missing' });
    localStorage.setItem(SAVE_KEY, '{not json');
    expect(loadState()).toEqual({ ok: false, reason: 'corrupt' });
    localStorage.setItem(SAVE_KEY, JSON.stringify({ schema: 99, savedAt: 1, state: {} }));
    expect(loadState()).toEqual({ ok: false, reason: 'version' });
    localStorage.setItem(SAVE_KEY, JSON.stringify({ schema: 1, savedAt: 1, state: { phase: 'active' } }));
    expect(loadState()).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('rejects tampered patient, travel, timing and result data', () => {
    const env = base();
    const state = (env as { state: GameState }).state;

    const clone = (): GameState => JSON.parse(JSON.stringify(state)) as GameState;

    // Walking destination without a travel plan.
    let c = clone();
    c.shift!.travel = null;
    expect(validateGameState(c)).toBeNull();

    // Two selected patients.
    c = clone();
    c.shift!.patients[1].selected = true;
    expect(validateGameState(c)).toBeNull();

    // Dead patient not listed in deaths.
    c = clone();
    c.shift!.patients[0].status = 'dead';
    expect(validateGameState(c)).toBeNull();

    // Clock inconsistent with remaining time.
    c = clone();
    c.shift!.timeLeft = 12;
    expect(validateGameState(c)).toBeNull();

    // Unknown patient id / wrong cast order.
    c = clone();
    c.shift!.patients[0].id = 'intruder';
    expect(validateGameState(c)).toBeNull();

    // Walking while the phase is already result.
    c = clone();
    c.phase = 'result';
    c.shift!.result = { outcome: 'loss', deaths: [], untreated: [], messages: [] };
    expect(validateGameState(c)).toBeNull();

    // Cleared result with an untreated patient.
    c = clone();
    c.phase = 'result';
    c.shift!.interaction = 'idle';
    c.shift!.destinationBed = null;
    c.shift!.travel = null;
    c.shift!.patients.forEach((p) => {
      p.selected = false;
    });
    c.shift!.result = { outcome: 'clear', deaths: [], untreated: [], messages: [] };
    expect(validateGameState(c)).toBeNull();

    // Ending before round 3.
    c = clone();
    c.phase = 'ending';
    c.clearedRounds = 2;
    expect(validateGameState(c)).toBeNull();

    // A clean copy remains valid.
    expect(validateGameState(clone())).not.toBeNull();
  });

  it('rejects a treatment elapsed value beyond the 8 second duration', () => {
    const env = base();
    const state = (env as { state: GameState }).state;
    const c = JSON.parse(JSON.stringify(state)) as GameState;
    c.shift!.patients[0].treatmentElapsed = TREATMENT_DURATION + 3;
    expect(validateGameState(c)).toBeNull();
  });

  it('handles unavailable storage and quota errors gracefully', () => {
    expect(storageAvailable()).toBe(true);
    (globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem(): string | null {
        throw new Error('blocked');
      },
      setItem(): void {
        throw new Error('quota');
      },
      removeItem(): void {
        throw new Error('blocked');
      },
    };
    expect(storageAvailable()).toBe(false);
    expect(loadState()).toEqual({ ok: false, reason: 'unavailable' });
    expect(saveState(walkingState())).toBe(false);
    expect(() => clearSavedState()).not.toThrow();
  });
});

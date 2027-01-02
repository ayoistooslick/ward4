import { describe, expect, it } from 'vitest';
import {
  EARLY_DEADLINE,
  LATE_DEADLINE,
  SHIFT_DURATION,
  TREATMENT_DURATION,
  beginShift,
  continueFromResult,
  createShift,
  newGame,
  retryRun,
  selectBed,
  setPaused,
  startRun,
  updateGame,
  type GameEvent,
  type GameState,
} from '../src/game/sim/engine.ts';
import { BEDS, BED_IDS, NAV, SPEED, STANDS, findPath, pointAlong, polylineLength, segmentIntersectsRect } from '../src/game/ward/layout.ts';
import { PATIENTS, ROUNDS } from '../src/game/data/cast.ts';
import type { BedId } from '../src/game/data/cast.ts';

function activeRun(round: 1 | 2 | 3 = 1): GameState {
  const s = startRun();
  s.shift = createShift(round);
  s.round = round;
  s.phase = 'preshift';
  expect(beginShift(s)).toBe(true);
  return s;
}

/** Run the simulation until a condition or until time runs out. Returns events. */
function runUntil(state: GameState, seconds: number, step = 1 / 60): GameEvent[] {
  const all: GameEvent[] = [];
  const n = Math.round(seconds / step);
  for (let i = 0; i < n; i++) {
    all.push(...updateGame(state, step));
    if (state.phase !== 'active') break;
  }
  return all;
}

/** Walk to a bed and treat it fully. Returns events. */
function treat(state: GameState, bed: BedId): GameEvent[] {
  const ev: GameEvent[] = [];
  ev.push(...selectBed(state, bed));
  while (state.phase === 'active' && state.shift!.interaction !== 'idle') {
    ev.push(...updateGame(state, 1 / 60));
  }
  return ev;
}

function travelTime(from: 'H' | BedId, to: BedId): number {
  return polylineLength(findPath(from === 'H' ? 'H' : from, to)) / SPEED;
}

describe('round and cast data', () => {
  it('has 12 unique patients, 4 per round, one per bed', () => {
    expect(PATIENTS).toHaveLength(12);
    expect(new Set(PATIENTS.map((p) => p.id)).size).toBe(12);
    for (const r of [1, 2, 3] as const) {
      expect(ROUNDS[r]).toHaveLength(4);
      expect(ROUNDS[r].map((p) => p.bed)).toEqual(['A', 'B', 'C', 'D']);
      for (const p of ROUNDS[r]) {
        expect(p.round).toBe(r);
        expect(p.name.length).toBeGreaterThan(1);
      }
    }
  });

  it('has exactly 10s, 25s and no-death patients in every round', () => {
    for (const r of [1, 2, 3] as const) {
      expect(ROUNDS[r].map((p) => p.limit)).toEqual([EARLY_DEADLINE, LATE_DEADLINE, null, null]);
    }
  });

  it('keeps every corridor segment clear of every bed rectangle', () => {
    const nodes = Object.keys(NAV) as Array<keyof typeof NAV>;
    for (const from of nodes) {
      for (const to of nodes) {
        if (from === to) continue;
        const path = findPath(from, to);
        for (let i = 1; i < path.length; i++) {
          for (const bed of BED_IDS) {
            expect(
              segmentIntersectsRect(path[i - 1], path[i], BEDS[bed].rect, 2),
              `${from}->${to} segment ${i} crosses bed ${bed}`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it('has near-bed travel around 1.2s and far-bed travel around 2s+', () => {
    const times = BED_IDS.map((b) => travelTime('H', b));
    const min = Math.min(...times);
    const max = Math.max(...times);
    expect(min).toBeGreaterThan(1.0);
    expect(min).toBeLessThan(1.45);
    expect(max).toBeGreaterThan(1.95);
    expect(max).toBeLessThan(2.9);
  });
});

describe('pre-shift and start', () => {
  it('room starts frozen and clock does not run before Start', () => {
    const s = startRun();
    expect(s.phase).toBe('preshift');
    expect(s.shift!.elapsed).toBe(0);
    expect(s.shift!.timeLeft).toBe(SHIFT_DURATION);
    expect(updateGame(s, 5)).toEqual([]);
    expect(s.shift!.elapsed).toBe(0);
    expect(selectBed(s, 'A')).toEqual([]);
    expect(s.shift!.interaction).toBe('idle');
  });

  it('Start begins the 59-second clock immediately', () => {
    const s = activeRun();
    expect(s.phase).toBe('active');
    updateGame(s, 1);
    expect(s.shift!.elapsed).toBeCloseTo(1, 5);
    expect(s.shift!.timeLeft).toBeCloseTo(58, 5);
  });
});

describe('walking and treatment', () => {
  it('nurse walks to the selected bed, treatment starts only on arrival and takes 8s', () => {
    const s = activeRun();
    const events = selectBed(s, 'C');
    expect(events[0]).toMatchObject({ type: 'select', bed: 'C' });
    expect(s.shift!.interaction).toBe('walking');
    expect(s.shift!.patients.find((p) => p.bed === 'C')!.status).toBe('waiting');

    // Part-way: still walking, no treatment yet.
    runUntil(s, 0.5);
    expect(s.shift!.interaction).toBe('walking');
    expect(s.shift!.patients.find((p) => p.bed === 'C')!.status).toBe('waiting');

    const arrival = travelTime('H', 'C');
    const p = s.shift!.patients.find((x) => x.bed === 'C')!;
    let startedAt = -1;
    let doneAt = -1;
    let treatingBeforeDone = false;
    let checkedBeforeDone = false;
    for (let i = 0; i < 2000 && doneAt < 0; i++) {
      const ev = updateGame(s, 0.01);
      if (startedAt < 0 && ev.some((e) => e.type === 'treatStart')) {
        // Exact arrival instant = step end minus the part of the step already spent treating.
        startedAt = s.shift!.elapsed - p.treatmentElapsed;
        expect(s.shift!.interaction).toBe('treating');
        expect(p.status).toBe('treating');
        expect(p.treatmentElapsed).toBeLessThan(0.03);
      }
      if (startedAt >= 0 && !checkedBeforeDone && s.shift!.elapsed - startedAt > TREATMENT_DURATION - 0.15) {
        treatingBeforeDone = p.status === 'treating';
        checkedBeforeDone = true;
      }
      if (ev.some((e) => e.type === 'treatDone')) doneAt = s.shift!.elapsed;
    }
    expect(startedAt).toBeGreaterThan(0);
    // Treatment began when she reached the bed (within one 10ms step).
    expect(startedAt).toBeGreaterThanOrEqual(arrival - 0.02);
    expect(startedAt).toBeLessThan(arrival + 0.01);
    expect(treatingBeforeDone).toBe(true);
    expect(doneAt - startedAt).toBeGreaterThanOrEqual(TREATMENT_DURATION - 1e-6);
    expect(doneAt - startedAt).toBeLessThan(TREATMENT_DURATION + 0.03);
    expect(p.status).toBe('treated');
    expect(s.shift!.interaction).toBe('idle');
  });

  it('ignores every other selection during walking and treatment, and queues nothing', () => {
    const s = activeRun();
    selectBed(s, 'C');
    expect(selectBed(s, 'A')).toEqual([]);
    expect(s.shift!.destinationBed).toBe('C');
    expect(s.shift!.patients.filter((p) => p.selected).map((p) => p.bed)).toEqual(['C']);
    runUntil(s, 1.3);
    expect(s.shift!.interaction).toBe('treating');
    expect(selectBed(s, 'A')).toEqual([]);
    expect(selectBed(s, 'B')).toEqual([]);
    expect(s.shift!.destinationBed).toBe('C');
    runUntil(s, 8.1);
    expect(s.shift!.interaction).toBe('idle');
    // No hidden queued order.
    runUntil(s, 0.5);
    expect(s.shift!.interaction).toBe('idle');
    expect(s.shift!.patients.find((p) => p.bed === 'A')!.status).toBe('waiting');
  });

  it('treatment cannot be cancelled once it has started', () => {
    const s = activeRun();
    selectBed(s, 'C');
    runUntil(s, 2);
    expect(s.shift!.interaction).toBe('treating');
    expect(selectBed(s, 'D')).toEqual([]);
    expect(selectBed(s, 'A')).toEqual([]);
    expect(s.shift!.destinationBed).toBe('C');
  });
});

describe('deadlines', () => {
  it('a wrong first choice misses the 10-second patient and locks that bed', () => {
    const s = activeRun(1);
    // Treat noisy Sophie first, then head to Paul: arrival is after 10.0s.
    treat(s, 'C');
    expect(s.phase).toBe('active');
    treat(s, 'A'); // nurse walks, Paul dies while she walks, nobody gets treated at A
    const paul = s.shift!.patients.find((p) => p.id === 'paul')!;
    expect(paul.status).toBe('dead');
    expect(s.shift!.alert).toBe('Patient Paul is dead.');
    // Shift continues, dead bed is locked.
    expect(s.phase).toBe('active');
    expect(s.shift!.interaction).toBe('idle');
    expect(selectBed(s, 'A')).toEqual([]);
    // Remaining patients can still be treated, but the shift is a loss.
    treat(s, 'B');
    treat(s, 'D');
    expect(s.shift!.patients.find((p) => p.id === 'ivan')!.status).toBe('treated');
    expect(s.phase).toBe('result');
    expect(s.shift!.result!.outcome).toBe('loss');
    expect(s.shift!.result!.deaths).toEqual(['paul']);
  });

  it('every wrong first choice loses the 10-second patient when the player heads to A next', () => {
    for (const first of ['B', 'C', 'D'] as BedId[]) {
      const s = activeRun(1);
      treat(s, first);
      if (s.phase === 'active') treat(s, 'A');
      const paul = s.shift!.patients.find((p) => p.id === 'paul')!;
      expect(paul.status, `first=${first}`).toBe('dead');
      expect(paul.treatmentElapsed, `first=${first}`).toBe(0);
    }
  });

  it('intended order clears with the 25s patient in time, for every round', () => {
    for (const round of [1, 2, 3] as const) {
      const s = activeRun(round);
      const defs = ROUNDS[round];
      const events: GameEvent[] = [];
      events.push(...treat(s, 'A'));
      const earlyStart = events.find((e) => e.type === 'treatStart' && e.bed === 'A');
      expect(earlyStart).toBeDefined();
      const firstTreatDone = s.shift!.elapsed;
      expect(firstTreatDone).toBeLessThan(11);

      const evB = treat(s, 'B');
      const lateStartEvent = evB.find((e) => e.type === 'treatStart');
      expect(lateStartEvent).toBeDefined();
      // 25s patient treatment started before deadline (checked implicitly by being treated).
      expect(s.shift!.patients.find((p) => p.bed === 'B')!.status).toBe('treated');

      treat(s, 'C');
      expect(s.phase).toBe('active');
      expect(s.shift!.patients.find((p) => p.bed === 'D')!.status).toBe('waiting');
      treat(s, 'D');
      expect(s.phase).toBe('result');
      expect(s.shift!.result!.outcome).toBe('clear');
      expect(s.shift!.result!.deaths).toEqual([]);
      expect(s.shift!.result!.untreated).toEqual([]);
      expect(s.shift!.patients.every((p) => p.status === 'treated')).toBe(true);
      expect(s.shift!.elapsed).toBeLessThan(SHIFT_DURATION);
      expect(defs[1].limit).toBe(25);
    }
  });

  it('final two patients are flexible in order', () => {
    for (const order of [['A', 'B', 'D', 'C'], ['A', 'B', 'C', 'D']] as BedId[][]) {
      const s = activeRun(2);
      for (const bed of order) treat(s, bed);
      expect(s.phase).toBe('result');
      expect(s.shift!.result!.outcome).toBe('clear');
    }
  });

  it('death does not end the shift, and the fourth completion stops the clock at once', () => {
    const s = activeRun(3);
    // Treat Amara first, then walk toward Grace: Grace dies at 10.0s while the nurse walks.
    treat(s, 'C');
    expect(s.shift!.patients.find((p) => p.id === 'grace')!.status).toBe('waiting');
    treat(s, 'A');
    expect(s.shift!.patients.find((p) => p.id === 'grace')!.status).toBe('dead');
    expect(s.phase).toBe('active');
    treat(s, 'B');
    expect(s.phase).toBe('active');
    treat(s, 'D');
    // All resolved (3 treated + 1 dead): result, loss; clock stopped at once.
    expect(s.phase).toBe('result');
    expect(s.shift!.result!.outcome).toBe('loss');
    expect(s.shift!.result!.deaths).toEqual(['grace']);
    expect(s.shift!.elapsed).toBeLessThan(SHIFT_DURATION - 5);
  });

  it('non-critical patients never die, however long they wait', () => {
    const s = activeRun(1);
    // Let the clock almost run out while doing nothing.
    runUntil(s, SHIFT_DURATION - 0.1, 0.05);
    const paul = s.shift!.patients.find((p) => p.id === 'paul')!;
    const ivan = s.shift!.patients.find((p) => p.id === 'ivan')!;
    const sophie = s.shift!.patients.find((p) => p.id === 'sophie')!;
    const derek = s.shift!.patients.find((p) => p.id === 'derek')!;
    expect(paul.status).toBe('dead');
    expect(ivan.status).toBe('dead');
    expect(sophie.status).toBe('waiting');
    expect(derek.status).toBe('waiting');
  });

  it('each deadline triggers exactly once', () => {
    const s = activeRun(1);
    const deaths: GameEvent[] = [];
    for (let i = 0; i < 60 * 40; i++) {
      deaths.push(...updateGame(s, 1 / 60).filter((e) => e.type === 'death'));
    }
    expect(deaths.filter((e) => e.type === 'death' && e.patientId === 'paul')).toHaveLength(1);
    expect(deaths.filter((e) => e.type === 'death' && e.patientId === 'ivan')).toHaveLength(1);
    expect(deaths).toHaveLength(2);
  });
});

describe('deadline boundaries (treatment start vs 10.0s and 25.0s)', () => {
  /**
   * Build a state where the nurse is walking to `bed` and will arrive at
   * exactly `arriveAt` seconds. Then step over the boundary by `delta`.
   */
  function stateArrivingAt(bed: BedId, arriveAt: number, delta: number): { state: GameState; patientId: string } {
    const s = activeRun(1);
    const def = ROUNDS[1].find((p) => p.bed === bed)!;
    const dur = travelTime('H', bed);
    // Advance the shared clock to (arriveAt + delta - travel time), then select
    // the bed and walk for exactly the travel duration.
    const pre = arriveAt + delta - dur;
    if (pre < -1e-9) throw new Error('arriveAt too small for this helper');
    if (pre > 0) updateGame(s, pre);
    if (s.phase !== 'active') throw new Error('shift ended before selection');
    selectBed(s, bed);
    updateGame(s, dur + 0.0001);
    return { state: s, patientId: def.id };
  }

  it('10s patient: starting at 9.9s succeeds', () => {
    const { state, patientId } = stateArrivingAt('A', 9.9, 0);
    expect(state.shift!.patients.find((p) => p.id === patientId)!.status).toBe('treating');
  });

  it('10s patient: starting exactly at 10.0s succeeds', () => {
    const { state, patientId } = stateArrivingAt('A', 10.0, 0);
    expect(state.shift!.patients.find((p) => p.id === patientId)!.status).toBe('treating');
    expect(state.shift!.patients.find((p) => p.id === patientId)!.status).not.toBe('dead');
  });

  it('10s patient: starting at 10.01s is too late', () => {
    const { state, patientId } = stateArrivingAt('A', 10.0, 0.01);
    expect(state.shift!.patients.find((p) => p.id === patientId)!.status).toBe('dead');
    expect(state.shift!.destinationBed).toBeNull();
    expect(state.shift!.interaction).toBe('idle');
  });

  it('25s patient: starting at 24.9s succeeds, exactly 25.0s succeeds, 25.01s dies', () => {
    const ok1 = stateArrivingAt('B', 24.9, 0);
    expect(ok1.state.shift!.patients.find((p) => p.id === ok1.patientId)!.status).toBe('treating');
    const ok2 = stateArrivingAt('B', 25.0, 0);
    expect(ok2.state.shift!.patients.find((p) => p.id === ok2.patientId)!.status).toBe('treating');
    const bad = stateArrivingAt('B', 25.0, 0.01);
    expect(bad.state.shift!.patients.find((p) => p.id === bad.patientId)!.status).toBe('dead');
  });
});

describe('shift result flow', () => {
  it('clock at zero with untreated patients is a loss with exact copy', () => {
    const s = activeRun(1);
    treat(s, 'A');
    runUntil(s, SHIFT_DURATION, 0.05);
    expect(s.phase).toBe('result');
    expect(s.shift!.result!.outcome).toBe('loss');
    const untreated = ['ivan', 'sophie', 'derek'];
    // Ivan (25s) has died; Sophie and Derek are untreated.
    expect(s.shift!.result!.deaths).toEqual(['ivan']);
    expect(s.shift!.result!.untreated).toEqual(['sophie', 'derek']);
    expect(s.shift!.result!.messages).toContain('Patient Ivan is dead.');
    expect(s.shift!.result!.messages).toContain('Shift over. Sophie was not treated.');
    expect(s.shift!.result!.messages).toContain('Shift over. Derek was not treated.');
    void untreated;
  });

  it('Continue moves to the next pre-shift screen; round 3 clear goes to ending', () => {
    const s = activeRun(1);
    treat(s, 'A');
    treat(s, 'B');
    treat(s, 'C');
    treat(s, 'D');
    expect(s.phase).toBe('result');
    expect(s.shift!.result!.outcome).toBe('clear');
    expect(s.clearedRounds).toBe(1);
    // No automatic next round.
    updateGame(s, 5);
    expect(s.phase).toBe('result');
    expect(continueFromResult(s)).toBe(true);
    expect(s.phase).toBe('preshift');
    expect(s.round).toBe(2);
    expect(s.shift!.round).toBe(2);
    expect(s.shift!.patients.map((p) => p.id)).toEqual(ROUNDS[2].map((p) => p.id));
    expect(s.shift!.elapsed).toBe(0);

    // Clear rounds 2 and 3.
    for (const r of [2, 3] as const) {
      expect(beginShift(s)).toBe(true);
      for (const bed of ['A', 'B', 'C', 'D'] as BedId[]) treat(s, bed);
      expect(s.phase).toBe('result');
      expect(s.shift!.result!.outcome).toBe('clear');
      if (r < 3) expect(continueFromResult(s)).toBe(true);
    }
    expect(s.clearedRounds).toBe(3);
    expect(continueFromResult(s)).toBe(true);
    expect(s.phase).toBe('ending');
  });

  it('Retry resets the whole run to round 1 with the same cast and timing', () => {
    const s = activeRun(2);
    s.clearedRounds = 1;
    treat(s, 'C');
    runUntil(s, SHIFT_DURATION, 0.05);
    expect(s.phase).toBe('result');
    expect(s.shift!.result!.outcome).toBe('loss');
    const retried = retryRun(s);
    expect(retried.phase).toBe('preshift');
    expect(retried.round).toBe(1);
    expect(retried.clearedRounds).toBe(0);
    expect(retried.shift!.round).toBe(1);
    expect(retried.shift!.patients.map((p) => p.id)).toEqual(['paul', 'ivan', 'sophie', 'derek']);
    expect(retried.shift!.elapsed).toBe(0);
  });

  it('a loss cannot continue to the next round', () => {
    const s = activeRun(1);
    runUntil(s, SHIFT_DURATION, 0.05);
    expect(s.phase).toBe('result');
    expect(s.shift!.result!.outcome).toBe('loss');
    expect(continueFromResult(s)).toBe(false);
    expect(s.phase).toBe('result');
  });
});

describe('pause, determinism and frame-rate independence', () => {
  it('pause freezes the clock, walking and treatment', () => {
    const s = activeRun(1);
    selectBed(s, 'A');
    runUntil(s, 0.75);
    setPaused(s, true);
    const snapshot = JSON.stringify(s);
    expect(updateGame(s, 10)).toEqual([]);
    expect(JSON.stringify(s)).toBe(snapshot);
    setPaused(s, false);
    updateGame(s, 0.25);
    expect(s.shift!.elapsed).toBeCloseTo(1.0, 6);
  });

  it('gives the same outcome at 30, 60 and 144 fps', () => {
    const results: string[] = [];
    for (const fps of [20, 30, 60, 144]) {
      const s = activeRun(1);
      const step = 1 / fps;
      const plan: BedId[] = ['A', 'B', 'C', 'D'];
      let idx = 0;
      let events: GameEvent[] = [];
      let guard = 0;
      while (s.phase === 'active' && guard++ < 100000) {
        const ev = updateGame(s, step);
        events.push(...ev);
        if (ev.some((e) => e.type === 'treatDone')) idx++;
        if (s.shift!.interaction === 'idle' && idx < plan.length) {
          const sel = selectBed(s, plan[idx]);
          if (sel.length === 0 && s.phase === 'active') {
            // arrival happened on this frame: treatDone and settle in same step
          }
        }
      }
      expect(s.phase).toBe('result');
      expect(s.shift!.result!.outcome).toBe('clear');
      const starts = events.filter((e) => e.type === 'treatStart').map((e) => e.bed);
      results.push(`${starts.join('')}|${s.shift!.elapsed.toFixed(1)}|${s.shift!.patients.map((p) => p.status).join(',')}`);
    }
    // Same event order, same completion time (±0.05s of one frame), same states.
    expect(new Set(results).size).toBe(1);
  });

  it('start point is the ward home and reachable positions are deterministic', () => {
    const s = activeRun(1);
    selectBed(s, 'A');
    const travel = s.shift!.travel!;
    expect(travel.points[0]).toEqual({ x: 1000, y: 215 });
    expect(travel.points[travel.points.length - 1]).toEqual(STANDS.A);
    const mid = pointAlong(travel.points, travel.length / 2);
    expect(Number.isFinite(mid.x)).toBe(true);
    expect(Number.isFinite(mid.y)).toBe(true);
  });

  it('newGame is title, startRun clears alert and result', () => {
    const g = newGame();
    expect(g.phase).toBe('title');
    expect(g.shift).toBeNull();
    const s = startRun(g);
    expect(s.phase).toBe('preshift');
    expect(s.runId).toBe(1);
    expect(s.alert).toBeNull();
  });
});

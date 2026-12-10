import { describe, expect, it } from 'vitest';
import {
  advance,
  gapMs,
  maxUp,
  newRound,
  placeCritter,
  progress,
  ROUND_MS,
  tap,
  upMs,
  type CritterKind,
  type WhackEvent,
  type WhackState,
} from '@/gopher/logic';

/** Rng that cycles through the given values. */
function seq(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

/** Small seeded LCG so the full-round test is repeatable. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** A round with the spawn timer pushed far out, so only placed critters are up. */
function quietRound(): WhackState {
  const s = newRound();
  s.spawnInMs = ROUND_MS;
  return s;
}

describe('gopher whack rules', () => {
  it('starts an empty round', () => {
    expect(newRound()).toEqual({
      elapsedMs: 0,
      roundMs: 60_000,
      critters: [],
      spawnInMs: 600,
      score: 0,
      bonked: 0,
      rabbitTaps: 0,
      streak: 0,
      done: false,
    });
  });

  it('pops the first critter after the opening pause', () => {
    const s = newRound();
    expect(advance(s, 599, seq(0, 0.99))).toEqual([]);
    expect(advance(s, 1, seq(0, 0.99))).toEqual([{ type: 'spawn', hole: 0 }]);
    expect(s.critters).toHaveLength(1);
    const [critter] = s.critters;
    expect(critter.kind).toBe('gopher');
    expect(critter.hole).toBe(0);
    expect(critter.leftMs).toBe(upMs(progress(s)));
    expect(critter.leftMs).toBe(1494);
    expect(critter.totalMs).toBe(1494);
  });

  it('rolls rabbits and hat gophers at the agreed odds', () => {
    const kinds = [0, 0.2, 0.5].map((roll) => {
      const s = newRound();
      advance(s, 600, seq(0, roll));
      return s.critters[0].kind;
    });
    expect(kinds).toEqual(['rabbit', 'hat', 'gopher']);
  });

  it('never has two rabbits up', () => {
    const s = newRound();
    s.elapsedMs = 31_000;
    placeCritter(s, 'rabbit', 4);
    s.spawnInMs = 1;
    expect(advance(s, 1, seq(0, 0))).toEqual([{ type: 'spawn', hole: 0 }]);
    expect(s.critters.map((c) => c.kind).sort()).toEqual(['gopher', 'rabbit']);
  });

  it('ramps smoothly from 1.5 s to 0.9 s and from one up to two', () => {
    expect(upMs(0)).toBe(1500);
    expect(upMs(0.5)).toBe(1200);
    expect(upMs(1)).toBe(900);
    expect(upMs(-1)).toBe(1500);
    expect(upMs(2)).toBe(900);
    const ramp = Array.from({ length: 11 }, (_, i) => upMs(i / 10));
    ramp.slice(1).forEach((ms, i) => expect(ms).toBeLessThanOrEqual(ramp[i]));
    expect(maxUp(0)).toBe(1);
    expect(maxUp(0.49)).toBe(1);
    expect(maxUp(0.5)).toBe(2);
    expect(maxUp(1)).toBe(2);
    expect(gapMs(0)).toBe(700);
    expect(gapMs(1)).toBe(350);
  });

  it('lets a missed gopher duck with no penalty', () => {
    const s = newRound();
    placeCritter(s, 'gopher', 3);
    s.score = 2;
    s.streak = 2;
    const events = advance(s, 1500, seq(0, 0.99));
    expect(events).toContainEqual({ type: 'duck', hole: 3 });
    expect(s.critters.some((c) => c.hole === 3)).toBe(false);
    expect(s.score).toBe(2);
    expect(s.streak).toBe(2);
  });

  it('bonks a gopher for a point', () => {
    const s = quietRound();
    placeCritter(s, 'gopher', 4);
    expect(tap(s, 4)).toEqual([{ type: 'bonk', hole: 4 }]);
    expect(s.score).toBe(1);
    expect(s.bonked).toBe(1);
    expect(s.critters).toEqual([]);
  });

  it('scores a double tap once', () => {
    const s = quietRound();
    placeCritter(s, 'gopher', 4);
    tap(s, 4);
    expect(tap(s, 4)).toEqual([]);
    expect(s.score).toBe(1);
  });

  it('ignores empty holes and bad hole numbers', () => {
    const s = quietRound();
    placeCritter(s, 'gopher', 0);
    s.score = 2;
    s.streak = 1;
    for (const hole of [5, -1, 9, 1.5, NaN]) expect(tap(s, hole)).toEqual([]);
    expect(s.score).toBe(2);
    expect(s.streak).toBe(1);
    expect(s.critters).toHaveLength(1);
  });

  it('pays +1 for three in a row', () => {
    const s = quietRound();
    const scores: number[] = [];
    let last: WhackEvent[] = [];
    for (const hole of [1, 2, 3]) {
      placeCritter(s, 'gopher', hole);
      last = tap(s, hole);
      scores.push(s.score);
    }
    expect(scores).toEqual([1, 2, 4]);
    expect(last).toEqual([
      { type: 'bonk', hole: 3 },
      { type: 'streak', hole: 3 },
    ]);
    expect(s.streak).toBe(0);
  });

  it('counts a straw-hat gopher as 3 and as part of the streak', () => {
    const s = quietRound();
    placeCritter(s, 'hat', 7);
    expect(tap(s, 7)).toEqual([{ type: 'hat-bonk', hole: 7 }]);
    expect(s.score).toBe(3);
    expect(s.bonked).toBe(1);
    expect(s.streak).toBe(1);
  });

  it('takes one point for a rabbit, never below zero, and resets the streak', () => {
    const s = quietRound();
    s.score = 2;
    s.streak = 2;
    s.bonked = 5;
    placeCritter(s, 'rabbit', 2);
    expect(tap(s, 2)).toEqual([{ type: 'rabbit-tap', hole: 2 }]);
    expect(s.score).toBe(1);
    expect(s.streak).toBe(0);
    expect(s.bonked).toBe(5);
    expect(s.critters).toEqual([]);

    const broke = quietRound();
    placeCritter(broke, 'rabbit', 2);
    tap(broke, 2);
    expect(broke.score).toBe(0);
  });

  it('plays a whole round within the pace limits', () => {
    const s = newRound();
    const rng = lcg(42);
    let finishes = 0;
    let spawns = 0;
    while (!s.done) {
      const events = advance(s, 50, rng);
      finishes += events.filter((e) => e.type === 'finish').length;
      spawns += events.filter((e) => e.type === 'spawn').length;
      const limit = s.done ? 0 : maxUp(progress(s));
      expect(s.critters.length).toBeLessThanOrEqual(limit);
      if (s.elapsedMs < 30_000) expect(s.critters.length).toBeLessThanOrEqual(1);
      const holes = s.critters.map((c) => c.hole);
      expect(new Set(holes).size).toBe(holes.length);
      expect(s.critters.filter((c) => c.kind === 'rabbit').length).toBeLessThanOrEqual(1);
    }
    expect(spawns).toBeGreaterThan(0);
    expect(finishes).toBe(1);
    expect(s.elapsedMs).toBe(60_000);
    expect(s.done).toBe(true);
    expect(s.critters).toEqual([]);
  });

  it('survives a huge time jump', () => {
    const s = newRound();
    expect(advance(s, 600_000, seq(0, 0.99))).toEqual([{ type: 'finish', hole: -1 }]);
    expect(s.elapsedMs).toBe(60_000);
    expect(advance(s, 50, seq(0, 0.99))).toEqual([]);
    placeCritter(s, 'gopher', 0);
    expect(tap(s, 0)).toEqual([]);
  });

  it('treats a non-finite time step as no time passing', () => {
    const s = newRound();
    for (const dt of [NaN, Infinity, -Infinity]) {
      expect(advance(s, dt, seq(0, 0.99))).toEqual([]);
      expect(s.elapsedMs).toBe(0);
    }
    advance(s, 100, seq(0, 0.99));
    expect(s.elapsedMs).toBe(100);
  });
});

describe('time bonus and penalty', () => {
  function hit(s: WhackState, kind: CritterKind, hole = 0): WhackEvent[] {
    placeCritter(s, kind, hole);
    return tap(s, hole);
  }

  function hits(s: WhackState, kind: CritterKind, count: number): WhackEvent[][] {
    return Array.from({ length: count }, () => hit(s, kind));
  }

  const isBonus = (e: WhackEvent): boolean => e.type === 'time-bonus';

  it('adds 5 s for every 10 gophers bonked', () => {
    const s = quietRound();
    const first = hits(s, 'gopher', 9);
    expect(s.roundMs).toBe(60_000);
    expect(first.flat().some(isBonus)).toBe(false);
    expect(hit(s, 'gopher')).toEqual([
      { type: 'bonk', hole: 0 },
      { type: 'time-bonus', hole: 0 },
    ]);
    expect(s.roundMs).toBe(65_000);
    hits(s, 'gopher', 10);
    expect(s.roundMs).toBe(70_000);
  });

  it('counts hat gophers toward the bonus', () => {
    const s = quietRound();
    hits(s, 'gopher', 9);
    const last = hit(s, 'hat');
    expect(last[last.length - 1].type).toBe('time-bonus');
    expect(s.roundMs).toBe(65_000);
  });

  it('keeps the gopher count through misses and rabbits', () => {
    const s = quietRound();
    hits(s, 'gopher', 5);
    placeCritter(s, 'gopher', 5);
    expect(advance(s, 1500, seq(0, 0.99))).toContainEqual({ type: 'duck', hole: 5 });
    hit(s, 'rabbit');
    hits(s, 'gopher', 5);
    expect(s.bonked).toBe(10);
    expect(s.roundMs).toBe(65_000);
  });

  it('never stretches the round past 90 s', () => {
    const s = quietRound();
    hits(s, 'gopher', 60);
    expect(s.roundMs).toBe(90_000);
    const more = hits(s, 'gopher', 10);
    expect(s.roundMs).toBe(90_000);
    expect(more.flat().some(isBonus)).toBe(false);
  });

  it('takes 5 s off for every 3 rabbits tapped', () => {
    const s = quietRound();
    hits(s, 'rabbit', 2);
    expect(s.roundMs).toBe(60_000);
    expect(s.rabbitTaps).toBe(2);
    expect(hit(s, 'rabbit')).toEqual([
      { type: 'rabbit-tap', hole: 0 },
      { type: 'time-penalty', hole: 0 },
    ]);
    expect(s.roundMs).toBe(55_000);
    expect(s.done).toBe(false);
    hits(s, 'rabbit', 3);
    expect(s.roundMs).toBe(50_000);
  });

  it('never penalises empty-hole taps', () => {
    const s = quietRound();
    for (let i = 0; i < 10; i += 1) expect(tap(s, 0)).toEqual([]);
    expect(s.rabbitTaps).toBe(0);
    expect(s.roundMs).toBe(60_000);
  });

  it('ends the round gently when a penalty leaves no time', () => {
    for (const at of [57_000, 55_000]) {
      const s = quietRound();
      s.elapsedMs = at;
      s.rabbitTaps = 2;
      placeCritter(s, 'gopher', 1);
      expect(hit(s, 'rabbit')).toEqual([
        { type: 'rabbit-tap', hole: 0 },
        { type: 'time-penalty', hole: 0 },
        { type: 'finish', hole: -1 },
      ]);
      expect(s.done).toBe(true);
      expect(s.critters).toEqual([]);
      expect(s.roundMs).toBe(at);
      expect(s.elapsedMs).toBe(at);
      expect(advance(s, 50, seq(0, 0.99))).toEqual([]);
      expect(hit(s, 'rabbit')).toEqual([]);
    }
  });

  it('ties progress and pace to the stretched round', () => {
    expect(progress({ elapsedMs: 30_000, roundMs: 60_000 })).toBe(0.5);
    const stretched = progress({ elapsedMs: 30_000, roundMs: 90_000 });
    expect(stretched).toBeCloseTo(1 / 3);
    expect(maxUp(stretched)).toBe(1);
    expect(progress({ elapsedMs: 95_000, roundMs: 90_000 })).toBe(1);
  });

  it('plays a stretched round to its own end', () => {
    const s = newRound();
    s.roundMs = 90_000;
    const rng = lcg(7);
    let finishes = 0;
    while (!s.done) {
      const before = s.elapsedMs;
      const events = advance(s, 50, rng);
      const finished = events.filter((e) => e.type === 'finish').length;
      if (finished > 0) expect(before).toBeLessThan(90_000);
      if (s.elapsedMs < 90_000) expect(finished).toBe(0);
      finishes += finished;
    }
    expect(finishes).toBe(1);
    expect(s.elapsedMs).toBe(90_000);
  });

  it('survives a huge time jump on a changed round', () => {
    for (const roundMs of [65_000, 55_000]) {
      const s = newRound();
      s.roundMs = roundMs;
      expect(advance(s, 600_000, seq(0, 0.99))).toEqual([{ type: 'finish', hole: -1 }]);
      expect(s.elapsedMs).toBe(roundMs);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  advance,
  aimAt,
  fallMs,
  gapMs,
  HEN_XS,
  maxEggs,
  newRound,
  placeBasket,
  placeEgg,
  steer,
  type EggKind,
  type HenEvent,
  type HenState,
} from '@/hen/logic';
import { progress } from '@/timed/clock';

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

/** A round with the spawn timer pushed out forever, so only placed eggs fall. */
function quietRound(): HenState {
  const s = newRound();
  s.spawnInMs = Infinity;
  return s;
}

/** Drops an egg of `kind` just above the rim under the basket and lets it land. */
function land(s: HenState, kind: EggKind, hen = 1): HenEvent[] {
  placeBasket(s, HEN_XS[hen]);
  placeEgg(s, kind, hen, 0.99);
  return advance(s, 100);
}

function lands(s: HenState, kind: EggKind, count: number): HenEvent[][] {
  return Array.from({ length: count }, () => land(s, kind));
}

const isBonus = (e: HenEvent): boolean => e.type === 'time-bonus';

describe('hen catch rules', () => {
  it('starts an empty round', () => {
    expect(newRound()).toEqual({
      elapsedMs: 0,
      roundMs: 60_000,
      eggs: [],
      clucks: [],
      spawnInMs: 600,
      basketX: 0.5,
      targetX: null,
      steer: 0,
      score: 0,
      caught: 0,
      rottenCaught: 0,
      nextId: 1,
      done: false,
    });
  });

  it('a hen clucks first, then drops', () => {
    const s = newRound();
    expect(advance(s, 599, seq(0, 0.99))).toEqual([]);
    expect(advance(s, 1, seq(0, 0.99))).toEqual([{ type: 'cluck', hen: 0, x: 0.125 }]);
    expect(s.eggs).toEqual([]);
    const events: HenEvent[] = [];
    for (let t = 0; t < 700; t += 50) events.push(...advance(s, 50, seq(0, 0.99)));
    expect(events.filter((e) => e.type === 'drop')).toEqual([{ type: 'drop', hen: 0, x: 0.125 }]);
    expect(s.eggs).toHaveLength(1);
    expect(s.eggs[0].kind).toBe('brown');
    expect(s.eggs[0].x).toBeCloseTo(0.125);
  });

  it('rolls rotten and golden eggs at the agreed odds', () => {
    const kinds = [0, 0.2, 0.5].map((roll) => {
      const s = newRound();
      advance(s, 600, seq(0, roll));
      return s.clucks[0].kind;
    });
    expect(kinds).toEqual(['rotten', 'golden', 'brown']);
  });

  it('never has two rotten eggs at once', () => {
    const s = newRound();
    placeEgg(s, 'rotten', 2);
    s.spawnInMs = 1;
    expect(advance(s, 1, seq(0, 0))).toEqual([{ type: 'cluck', hen: 0, x: 0.125 }]);
    expect(s.clucks[0].kind).toBe('brown');
  });

  it('does not pick a hen that is already clucking', () => {
    const s = newRound();
    s.clucks.push({ hen: 0, kind: 'brown', leftMs: 700 });
    s.spawnInMs = 1;
    expect(advance(s, 1, seq(0, 0.99))).toEqual([{ type: 'cluck', hen: 1, x: 0.375 }]);
    expect(s.clucks.map((c) => c.hen)).toEqual([0, 1]);
  });

  it('ramps gently', () => {
    expect(fallMs(0)).toBe(2200);
    expect(fallMs(0.5)).toBe(1850);
    expect(fallMs(1)).toBe(1500);
    expect(fallMs(-1)).toBe(2200);
    expect(fallMs(2)).toBe(1500);
    expect(gapMs(0)).toBe(1100);
    expect(gapMs(1)).toBe(600);
    expect(maxEggs(0)).toBe(2);
    expect(maxEggs(0.49)).toBe(2);
    expect(maxEggs(0.5)).toBe(3);
    expect(maxEggs(1)).toBe(3);
  });

  it('catches a brown egg for a point', () => {
    const s = quietRound();
    placeBasket(s, 0.375);
    placeEgg(s, 'brown', 1, 0.99);
    expect(advance(s, 100)).toEqual([{ type: 'catch', hen: 1, x: 0.375 }]);
    expect(s.score).toBe(1);
    expect(s.caught).toBe(1);
    expect(s.eggs).toEqual([]);
  });

  it('pays 5 for a golden egg and counts it as one egg', () => {
    const s = quietRound();
    expect(land(s, 'golden')).toEqual([{ type: 'golden-catch', hen: 1, x: 0.375 }]);
    expect(s.score).toBe(5);
    expect(s.caught).toBe(1);
  });

  it('takes a point for a rotten egg, never below zero', () => {
    const s = quietRound();
    s.score = 2;
    s.caught = 4;
    expect(land(s, 'rotten')).toEqual([{ type: 'rotten-catch', hen: 1, x: 0.375 }]);
    expect(s.score).toBe(1);
    expect(s.rottenCaught).toBe(1);
    expect(s.caught).toBe(4);

    const z = quietRound();
    land(z, 'rotten');
    expect(z.score).toBe(0);
  });

  it('lets a missed egg splat with no penalty', () => {
    const s = quietRound();
    s.score = 3;
    placeBasket(s, 0.87);
    placeEgg(s, 'brown', 0, 0.99);
    expect(advance(s, 100)).toEqual([{ type: 'splat', hen: 0, x: 0.125 }]);
    expect(s.score).toBe(3);
    expect(s.caught).toBe(0);
    expect(s.rottenCaught).toBe(0);
    expect(s.eggs).toEqual([]);
    expect(s.done).toBe(false);
  });

  it('catches generously but not everywhere', () => {
    const near = quietRound();
    placeBasket(near, 0.375 + 0.15);
    placeEgg(near, 'brown', 1, 0.99);
    expect(advance(near, 100).map((e) => e.type)).toEqual(['catch']);

    const far = quietRound();
    placeBasket(far, 0.375 + 0.17);
    placeEgg(far, 'brown', 1, 0.99);
    expect(advance(far, 100).map((e) => e.type)).toEqual(['splat']);
  });

  it('scores an egg once', () => {
    const s = quietRound();
    land(s, 'brown');
    expect(advance(s, 100)).toEqual([]);
    expect(s.score).toBe(1);
  });

  it('glides the basket to where the pointer asks', () => {
    const s = quietRound();
    aimAt(s, 0.87);
    advance(s, 50);
    expect(s.basketX).toBeCloseTo(0.62);
    for (let t = 0; t < 500; t += 50) {
      advance(s, 50);
      expect(s.basketX).toBeLessThanOrEqual(0.87 + 1e-9);
    }
    expect(s.basketX).toBeCloseTo(0.87);
    aimAt(s, 5);
    expect(s.targetX).toBeCloseTo(0.87);
    aimAt(s, -5);
    expect(s.targetX).toBeCloseTo(0.13);
    aimAt(s, NaN);
    expect(s.targetX).toBeCloseTo(0.13);
  });

  it('steers with the keys', () => {
    const s = quietRound();
    steer(s, 1);
    advance(s, 100);
    expect(s.basketX).toBeCloseTo(0.64);
    steer(s, 0);
    advance(s, 100);
    expect(s.basketX).toBeCloseTo(0.64);
    steer(s, -1);
    for (let t = 0; t < 2000; t += 50) advance(s, 50);
    expect(s.basketX).toBeCloseTo(0.13);

    aimAt(s, 0.5);
    expect(s.steer).toBe(0);
    steer(s, 1);
    expect(s.targetX).toBeNull();
    aimAt(s, 0.5);
    steer(s, 0);
    expect(s.targetX).toBeCloseTo(0.5);
  });

  it('adds 5 s for every 10 good eggs', () => {
    const s = quietRound();
    const first = [...lands(s, 'brown', 5), land(s, 'golden'), ...lands(s, 'brown', 3)];
    land(s, 'rotten');
    land(s, 'rotten');
    placeBasket(s, 0.87);
    placeEgg(s, 'brown', 0, 0.99);
    expect(advance(s, 100).map((e) => e.type)).toEqual(['splat']);
    expect(s.roundMs).toBe(60_000);
    expect(first.flat().some(isBonus)).toBe(false);
    expect(s.caught).toBe(9);
    expect(land(s, 'brown')).toEqual([
      { type: 'catch', hen: 1, x: 0.375 },
      { type: 'time-bonus', hen: -1, x: 0.375 },
    ]);
    expect(s.roundMs).toBe(65_000);
  });

  it('never stretches the round past 90 s', () => {
    const s = quietRound();
    const events = lands(s, 'brown', 70).flat();
    expect(s.roundMs).toBe(90_000);
    expect(events.filter(isBonus)).toHaveLength(6);
  });

  it('takes 5 s off for every 3 rotten eggs', () => {
    const s = quietRound();
    lands(s, 'rotten', 2);
    expect(s.roundMs).toBe(60_000);
    expect(land(s, 'rotten')).toEqual([
      { type: 'rotten-catch', hen: 1, x: 0.375 },
      { type: 'time-penalty', hen: -1, x: 0.375 },
    ]);
    expect(s.roundMs).toBe(55_000);
    expect(s.done).toBe(false);
  });

  it('ends the round gently when a penalty leaves no time', () => {
    const s = quietRound();
    s.elapsedMs = 57_000;
    lands(s, 'rotten', 2);
    s.clucks.push({ hen: 3, kind: 'brown', leftMs: 700 });
    expect(land(s, 'rotten').map((e) => e.type)).toEqual([
      'rotten-catch',
      'time-penalty',
      'finish',
    ]);
    expect(s.done).toBe(true);
    expect(s.roundMs).toBe(s.elapsedMs);
    expect(s.eggs).toEqual([]);
    expect(s.clucks).toEqual([]);
  });

  it('plays a whole round within the pace limits', () => {
    const s = newRound();
    const rng = lcg(42);
    const aim = lcg(7);
    let finishes = 0;
    let clucks = 0;
    let catches = 0;
    let step = 0;
    while (!s.done) {
      if (step % 20 === 0) aimAt(s, HEN_XS[Math.floor(aim() * HEN_XS.length)]);
      step += 1;
      const events = advance(s, 50, rng);
      finishes += events.filter((e) => e.type === 'finish').length;
      catches += events.filter((e) => e.type.endsWith('catch')).length;
      const inAir = s.eggs.length + s.clucks.length;
      expect(inAir).toBeLessThanOrEqual(3);
      if (events.some((e) => e.type === 'cluck')) {
        clucks += 1;
        expect(inAir).toBeLessThanOrEqual(maxEggs(progress(s)));
      }
      const hens = s.clucks.map((c) => c.hen);
      expect(new Set(hens).size).toBe(hens.length);
      const rotten = [...s.eggs, ...s.clucks].filter((e) => e.kind === 'rotten');
      expect(rotten.length).toBeLessThanOrEqual(1);
      expect(s.basketX).toBeGreaterThanOrEqual(0.13 - 1e-9);
      expect(s.basketX).toBeLessThanOrEqual(0.87 + 1e-9);
    }
    expect(clucks).toBeGreaterThan(0);
    expect(catches).toBeGreaterThan(0);
    expect(finishes).toBe(1);
    expect(s.elapsedMs).toBe(s.roundMs);
    expect(s.eggs).toEqual([]);
    expect(s.clucks).toEqual([]);
  });

  it('survives a huge time jump', () => {
    const s = newRound();
    const events = advance(s, 600_000, seq(0, 0.99));
    expect(events.filter((e) => e.type === 'finish')).toHaveLength(1);
    expect(events).toEqual([{ type: 'finish', hen: -1, x: 0.5 }]);
    expect(s.elapsedMs).toBe(60_000);
    expect(advance(s, 50, seq(0, 0.99))).toEqual([]);
    aimAt(s, 0.2);
    steer(s, 1);
    expect(s.targetX).toBeNull();
    expect(s.steer).toBe(0);
    expect(s.basketX).toBeCloseTo(0.5);
  });

  it('treats a non-finite time step as no time passing', () => {
    const s = quietRound();
    placeEgg(s, 'brown', 2, 0.4);
    steer(s, 1);
    for (const dt of [NaN, Infinity, -Infinity]) {
      expect(advance(s, dt)).toEqual([]);
      expect(s.elapsedMs).toBe(0);
      expect(s.eggs).toHaveLength(1);
      expect(s.eggs[0].y).toBeCloseTo(0.4);
      expect(s.basketX).toBeCloseTo(0.5);
    }
  });
});

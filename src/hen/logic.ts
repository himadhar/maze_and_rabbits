/**
 * Pure Hen Catch rules: no DOM, timers or Date. Hens on a fence cluck, then drop eggs that fall
 * from y = 0 (the drop line) to y = 1 (the basket rim); `advance` moves the round on, `aimAt` and
 * `steer` move the basket. x is 0..1 across the yard.
 */

import { addTime, cutTime, isOver, newClock, progress, reached, tick } from '../timed/clock';

export type EggKind = 'brown' | 'golden' | 'rotten';

/** x: 0..1 across the yard (its hen's x). y: 0 at the drop line, 1 at the basket rim. */
export interface Egg {
  id: number;
  hen: number;
  kind: EggKind;
  x: number;
  y: number;
  fallMs: number;
}

/** A hen clucking and wiggling before she drops. */
export interface Cluck {
  hen: number;
  kind: EggKind;
  leftMs: number;
}

export interface HenState {
  elapsedMs: number;
  roundMs: number;
  eggs: Egg[];
  clucks: Cluck[];
  /** Counts down only while there is room for another egg. */
  spawnInMs: number;
  /** Basket centre, BASKET_HALF_W..1 - BASKET_HALF_W. */
  basketX: number;
  /** Where a pointer asked the basket to go; null when keys (or nothing) steer. */
  targetX: number | null;
  steer: -1 | 0 | 1;
  score: number;
  /** Good eggs caught (brown and golden, one each). */
  caught: number;
  rottenCaught: number;
  nextId: number;
  done: boolean;
}

export type HenEventType =
  | 'cluck'
  | 'drop'
  | 'catch'
  | 'golden-catch'
  | 'rotten-catch'
  | 'splat'
  | 'time-bonus'
  | 'time-penalty'
  | 'finish';

/** hen is -1 for 'finish' and the time events; x is the egg's x (basketX for finish/time events). */
export interface HenEvent {
  type: HenEventType;
  hen: number;
  x: number;
}

export const HENS = 4;
export const HEN_XS: readonly number[] = [0.125, 0.375, 0.625, 0.875];
export const FIRST_CLUCK_MS = 600;
export const TELEGRAPH_MS = 700;
export const FALL_START_MS = 2200;
export const FALL_END_MS = 1500;
export const GAP_START_MS = 1100;
export const GAP_END_MS = 600;
export const GOLDEN_CHANCE = 1 / 15;
export const ROTTEN_CHANCE = 1 / 6;
export const BROWN_POINTS = 1;
export const GOLDEN_POINTS = 5;
export const ROTTEN_PENALTY = 1;
/** Good eggs caught per time bonus. */
export const TIME_BONUS_EVERY = 10;
/** Rotten eggs caught per time penalty. */
export const TIME_PENALTY_EVERY = 3;
export const BASKET_HALF_W = 0.13;
export const CATCH_HALF_W = 0.16;
export const BASKET_START_X = 0.5;
/** Yard widths per second. */
export const GLIDE_PER_S = 2.4;
export const KEY_PER_S = 1.4;

export function newRound(): HenState {
  return {
    ...newClock(),
    eggs: [],
    clucks: [],
    spawnInMs: FIRST_CLUCK_MS,
    basketX: BASKET_START_X,
    targetX: null,
    steer: 0,
    score: 0,
    caught: 0,
    rottenCaught: 0,
    nextId: 1,
    done: false,
  };
}

/** How long an egg takes to fall: linear from FALL_START_MS to FALL_END_MS. */
export function fallMs(p: number): number {
  return lerp(FALL_START_MS, FALL_END_MS, clamp01(p));
}

/** Pause before the next hen clucks: linear from GAP_START_MS to GAP_END_MS. */
export function gapMs(p: number): number {
  return lerp(GAP_START_MS, GAP_END_MS, clamp01(p));
}

/** Eggs in the air (clucking hens included): two for the first half, three after. */
export function maxEggs(p: number): 2 | 3 {
  return p < 0.5 ? 2 : 3;
}

/** Moves the round on by `dtMs`; meant for frame-sized steps and starts at most one cluck. */
export function advance(
  state: HenState,
  dtMs: number,
  rng: () => number = Math.random,
): HenEvent[] {
  if (state.done) return [];
  const dt = tick(state, dtMs);

  moveBasket(state, dt);

  const events: HenEvent[] = [];
  const falling: Egg[] = [];
  for (const egg of state.eggs) {
    egg.y += dt / egg.fallMs;
    if (egg.y < 1) falling.push(egg);
  }
  const landed = state.eggs.filter((egg) => !falling.includes(egg));
  state.eggs = falling;
  for (const egg of landed) events.push(...resolve(state, egg));

  if (isOver(state)) {
    events.push(finish(state));
    return events;
  }

  const p = progress(state);
  const waiting: Cluck[] = [];
  for (const cluck of state.clucks) {
    cluck.leftMs -= dt;
    if (cluck.leftMs <= 0) {
      const egg = placeEgg(state, cluck.kind, cluck.hen);
      events.push({ type: 'drop', hen: egg.hen, x: egg.x });
    } else {
      waiting.push(cluck);
    }
  }
  state.clucks = waiting;

  if (state.eggs.length + state.clucks.length < maxEggs(p)) {
    state.spawnInMs -= dt;
    if (state.spawnInMs <= 0) {
      const hen = startCluck(state, rng);
      events.push({ type: 'cluck', hen, x: HEN_XS[hen] });
      state.spawnInMs = gapMs(p);
    }
  }
  return events;
}

/** Glide the basket toward a pointer's x. Ignored when done or x is not finite. */
export function aimAt(state: HenState, x: number): void {
  if (state.done || !Number.isFinite(x)) return;
  state.targetX = clampBasket(x);
  state.steer = 0;
}

/** Hold a key direction; a non-zero direction takes over from the pointer. */
export function steer(state: HenState, dir: -1 | 0 | 1): void {
  if (state.done) return;
  state.steer = dir;
  if (dir !== 0) state.targetX = null;
}

/** Adds an egg under `hen` at `y` (default 0) and returns it. For tests and the test hook. */
export function placeEgg(state: HenState, kind: EggKind, hen: number, y = 0): Egg {
  const egg: Egg = {
    id: state.nextId++,
    hen,
    kind,
    x: HEN_XS[hen],
    y,
    fallMs: fallMs(progress(state)),
  };
  state.eggs.push(egg);
  return egg;
}

/** Snaps the basket to `x` (clamped) and drops any pointer target. */
export function placeBasket(state: HenState, x: number): void {
  state.basketX = clampBasket(x);
  state.targetX = null;
}

function moveBasket(state: HenState, dt: number): void {
  let x = state.basketX;
  if (state.steer !== 0) {
    x += (state.steer * KEY_PER_S * dt) / 1000;
  } else if (state.targetX !== null) {
    const reach = (GLIDE_PER_S * dt) / 1000;
    const gap = state.targetX - x;
    x = Math.abs(gap) <= reach ? state.targetX : x + Math.sign(gap) * reach;
  }
  state.basketX = clampBasket(x);
}

/** Scores an egg that reached the rim: caught if it is over the basket, else it splats. */
function resolve(state: HenState, egg: Egg): HenEvent[] {
  const at = { hen: egg.hen, x: egg.x };
  if (Math.abs(egg.x - state.basketX) > CATCH_HALF_W) return [{ type: 'splat', ...at }];

  if (egg.kind === 'rotten') {
    state.score = Math.max(0, state.score - ROTTEN_PENALTY);
    state.rottenCaught += 1;
    const events: HenEvent[] = [{ type: 'rotten-catch', ...at }];
    if (reached(state.rottenCaught, TIME_PENALTY_EVERY)) {
      cutTime(state);
      events.push(timeEvent(state, 'time-penalty'));
    }
    return events;
  }

  const golden = egg.kind === 'golden';
  state.score += golden ? GOLDEN_POINTS : BROWN_POINTS;
  state.caught += 1;
  const events: HenEvent[] = [{ type: golden ? 'golden-catch' : 'catch', ...at }];
  if (reached(state.caught, TIME_BONUS_EVERY) && addTime(state)) {
    events.push(timeEvent(state, 'time-bonus'));
  }
  return events;
}

function timeEvent(state: HenState, type: 'time-bonus' | 'time-penalty' | 'finish'): HenEvent {
  return { type, hen: -1, x: state.basketX };
}

/** Ends the round: nothing in the air, nothing steering, elapsedMs equals roundMs. */
function finish(state: HenState): HenEvent {
  state.done = true;
  state.eggs = [];
  state.clucks = [];
  state.steer = 0;
  state.targetX = null;
  return timeEvent(state, 'finish');
}

/** Starts one cluck using exactly two rng calls: hen, then kind. Returns the hen. */
function startCluck(state: HenState, rng: () => number): number {
  const busy = new Set(state.clucks.map((c) => c.hen));
  const free = Array.from({ length: HENS }, (_, i) => i).filter((i) => !busy.has(i));
  const hen = free[Math.min(free.length - 1, Math.floor(rng() * free.length))];
  let kind = rollKind(rng());
  const rottenAround = [...state.eggs, ...state.clucks].some((e) => e.kind === 'rotten');
  if (kind === 'rotten' && rottenAround) kind = 'brown';
  state.clucks.push({ hen, kind, leftMs: TELEGRAPH_MS });
  return hen;
}

function rollKind(r: number): EggKind {
  if (r < ROTTEN_CHANCE) return 'rotten';
  if (r < ROTTEN_CHANCE + GOLDEN_CHANCE) return 'golden';
  return 'brown';
}

function clampBasket(x: number): number {
  return Math.min(1 - BASKET_HALF_W, Math.max(BASKET_HALF_W, x));
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

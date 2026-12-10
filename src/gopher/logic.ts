/** Pure Gopher Whack rules: no DOM, no timers. `advance` moves the clock, `tap` bonks a hole. */

export type CritterKind = 'gopher' | 'hat' | 'rabbit';

export interface Critter {
  hole: number;
  kind: CritterKind;
  leftMs: number;
  totalMs: number;
}

export interface WhackState {
  /** 0..roundMs. */
  elapsedMs: number;
  /**
   * This round's length: ROUND_MS, stretched by bonuses (up to MAX_ROUND_MS) and cut by
   * penalties.
   */
  roundMs: number;
  /** Currently up, at most one per hole. */
  critters: Critter[];
  /** Counts down only while there is room for another critter. */
  spawnInMs: number;
  score: number;
  /** Gophers bonked, hat gophers included. */
  bonked: number;
  /** Rabbits tapped this round; every TIME_PENALTY_EVERY of them takes TIME_STEP_MS off. */
  rabbitTaps: number;
  /** Bonks in a row toward the next streak bonus: 0..STREAK_LENGTH - 1. */
  streak: number;
  done: boolean;
}

export type WhackEventType =
  | 'spawn'
  | 'duck'
  | 'bonk'
  | 'hat-bonk'
  | 'rabbit-tap'
  | 'streak'
  | 'time-bonus'
  | 'time-penalty'
  | 'finish';

/** `hole` is -1 for 'finish'. */
export interface WhackEvent {
  type: WhackEventType;
  hole: number;
}

export const ROUND_MS = 60_000;
export const MAX_ROUND_MS = 90_000;
export const TIME_STEP_MS = 5_000;
/** Gophers bonked (hat gophers included) per time bonus. */
export const TIME_BONUS_EVERY = 10;
/** Rabbits tapped per time penalty. */
export const TIME_PENALTY_EVERY = 3;
export const HOLES = 9;
export const FIRST_SPAWN_MS = 600;
export const UP_START_MS = 1500;
export const UP_END_MS = 900;
export const GAP_START_MS = 700;
export const GAP_END_MS = 350;
export const RABBIT_CHANCE = 1 / 6;
export const HAT_CHANCE = 1 / 15;
export const GOPHER_POINTS = 1;
export const HAT_POINTS = 3;
export const RABBIT_PENALTY = 1;
export const STREAK_LENGTH = 3;
export const STREAK_BONUS = 1;

export function newRound(): WhackState {
  return {
    elapsedMs: 0,
    roundMs: ROUND_MS,
    critters: [],
    spawnInMs: FIRST_SPAWN_MS,
    score: 0,
    bonked: 0,
    rabbitTaps: 0,
    streak: 0,
    done: false,
  };
}

/** How far through the round we are, 0..1. */
export function progress(state: Pick<WhackState, 'elapsedMs' | 'roundMs'>): number {
  return clamp01(state.elapsedMs / state.roundMs);
}

/** How long a critter stays up: linear from UP_START_MS to UP_END_MS. */
export function upMs(p: number): number {
  return lerp(UP_START_MS, UP_END_MS, clamp01(p));
}

/** Pause before the next critter pops: linear from GAP_START_MS to GAP_END_MS. */
export function gapMs(p: number): number {
  return lerp(GAP_START_MS, GAP_END_MS, clamp01(p));
}

/** One critter up at a time for the first half, two after. */
export function maxUp(p: number): 1 | 2 {
  return p < 0.5 ? 1 : 2;
}

/** Moves the round on by `dtMs`; meant for frame-sized steps and spawns at most one critter. */
export function advance(
  state: WhackState,
  dtMs: number,
  rng: () => number = Math.random,
): WhackEvent[] {
  if (state.done) return [];
  // A non-finite step (a broken clock) counts as no time, so elapsedMs can never turn NaN.
  const step = Number.isFinite(dtMs) ? Math.max(dtMs, 0) : 0;
  const dt = Math.min(step, state.roundMs - state.elapsedMs);
  state.elapsedMs += dt;

  const events: WhackEvent[] = [];
  const stillUp: Critter[] = [];
  for (const critter of state.critters) {
    critter.leftMs -= dt;
    if (critter.leftMs <= 0) events.push({ type: 'duck', hole: critter.hole });
    else stillUp.push(critter);
  }
  state.critters = stillUp;

  if (state.elapsedMs >= state.roundMs) {
    events.push(finish(state));
    return events;
  }

  const p = progress(state);
  if (state.critters.length < maxUp(p)) {
    state.spawnInMs -= dt;
    if (state.spawnInMs <= 0) {
      events.push({ type: 'spawn', hole: spawn(state, rng) });
      state.spawnInMs = gapMs(p);
    }
  }
  return events;
}

/** Taps a hole. Empty holes, bad hole numbers and finished rounds do nothing. */
export function tap(state: WhackState, hole: number): WhackEvent[] {
  if (state.done || !Number.isInteger(hole) || hole < 0 || hole >= HOLES) return [];
  const critter = state.critters.find((c) => c.hole === hole);
  if (!critter) return [];
  state.critters = state.critters.filter((c) => c !== critter);

  if (critter.kind === 'rabbit') {
    state.score = Math.max(0, state.score - RABBIT_PENALTY);
    state.streak = 0;
    state.rabbitTaps += 1;
    const events: WhackEvent[] = [{ type: 'rabbit-tap', hole }];
    if (state.rabbitTaps % TIME_PENALTY_EVERY === 0) {
      // Never cut below the time already played; a cut to exactly now ends the round.
      state.roundMs = Math.max(state.elapsedMs, state.roundMs - TIME_STEP_MS);
      events.push({ type: 'time-penalty', hole });
      if (state.roundMs <= state.elapsedMs) events.push(finish(state));
    }
    return events;
  }

  const hat = critter.kind === 'hat';
  state.score += hat ? HAT_POINTS : GOPHER_POINTS;
  state.bonked += 1;
  state.streak += 1;
  const events: WhackEvent[] = [{ type: hat ? 'hat-bonk' : 'bonk', hole }];
  if (state.streak >= STREAK_LENGTH) {
    state.score += STREAK_BONUS;
    state.streak = 0;
    events.push({ type: 'streak', hole });
  }
  if (state.bonked % TIME_BONUS_EVERY === 0) {
    const roundMs = Math.min(MAX_ROUND_MS, state.roundMs + TIME_STEP_MS);
    if (roundMs > state.roundMs) {
      state.roundMs = roundMs;
      events.push({ type: 'time-bonus', hole });
    }
  }
  return events;
}

/** Ends the round: nothing stays up and elapsedMs equals roundMs. */
function finish(state: WhackState): WhackEvent {
  state.done = true;
  state.critters = [];
  return { type: 'finish', hole: -1 };
}

/**
 * Puts a fresh critter of `kind` in `hole`, replacing whatever was there. For tests and the
 * test hook.
 */
export function placeCritter(state: WhackState, kind: CritterKind, hole: number): void {
  state.critters = state.critters.filter((c) => c.hole !== hole);
  state.critters.push(freshCritter(state, kind, hole));
}

/** Pops one critter in a free hole using exactly two rng calls: hole, then kind. */
function spawn(state: WhackState, rng: () => number): number {
  const taken = new Set(state.critters.map((c) => c.hole));
  const free = Array.from({ length: HOLES }, (_, i) => i).filter((i) => !taken.has(i));
  const hole = free[Math.min(free.length - 1, Math.floor(rng() * free.length))];
  let kind = rollKind(rng());
  if (kind === 'rabbit' && state.critters.some((c) => c.kind === 'rabbit')) kind = 'gopher';
  state.critters.push(freshCritter(state, kind, hole));
  return hole;
}

function rollKind(r: number): CritterKind {
  if (r < RABBIT_CHANCE) return 'rabbit';
  if (r < RABBIT_CHANCE + HAT_CHANCE) return 'hat';
  return 'gopher';
}

function freshCritter(state: WhackState, kind: CritterKind, hole: number): Critter {
  const ms = upMs(progress(state));
  return { hole, kind, leftMs: ms, totalMs: ms };
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

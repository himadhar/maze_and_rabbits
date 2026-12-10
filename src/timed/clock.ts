/**
 * The shared timed-round clock: pure rules, no DOM, timers or Date. A round lasts ROUND_MS,
 * bonuses stretch it by TIME_STEP_MS up to MAX_ROUND_MS and penalties cut it, never below the
 * time already played. Time is only ever shown as the sun's arc (see sky.ts).
 */

export const ROUND_MS = 60_000;
export const MAX_ROUND_MS = 90_000;
export const TIME_STEP_MS = 5_000;

/** Any state object with these two fields is a clock; games keep them flat on their state. */
export interface RoundClock {
  /** 0..roundMs. */
  elapsedMs: number;
  /** This round's length: ROUND_MS, stretched by bonuses and cut by penalties. */
  roundMs: number;
}

export function newClock(): RoundClock {
  return { elapsedMs: 0, roundMs: ROUND_MS };
}

/** How far through the round we are, 0..1. */
export function progress(clock: RoundClock): number {
  return clamp01(clock.elapsedMs / clock.roundMs);
}

/** Adds time and returns the step actually applied: non-finite or negative counts as 0, and it never passes roundMs. */
export function tick(clock: RoundClock, dtMs: number): number {
  // A non-finite step (a broken clock) counts as no time, so elapsedMs can never turn NaN.
  const step = Number.isFinite(dtMs) ? Math.max(dtMs, 0) : 0;
  const dt = Math.max(0, Math.min(step, clock.roundMs - clock.elapsedMs));
  clock.elapsedMs += dt;
  return dt;
}

export function isOver(clock: RoundClock): boolean {
  return clock.elapsedMs >= clock.roundMs;
}

/** +TIME_STEP_MS, capped at MAX_ROUND_MS. True only if the round actually got longer. */
export function addTime(clock: RoundClock): boolean {
  const roundMs = Math.min(MAX_ROUND_MS, clock.roundMs + TIME_STEP_MS);
  if (roundMs <= clock.roundMs) return false;
  clock.roundMs = roundMs;
  return true;
}

/** −TIME_STEP_MS, never below elapsedMs. Returns isOver(clock) afterwards. */
export function cutTime(clock: RoundClock): boolean {
  // Never cut below the time already played; a cut to exactly now ends the round.
  clock.roundMs = Math.max(clock.elapsedMs, clock.roundMs - TIME_STEP_MS);
  return isOver(clock);
}

/** True when a running total has just hit a multiple of `every`: count > 0 && count % every === 0. */
export function reached(count: number, every: number): boolean {
  return count > 0 && count % every === 0;
}

/** x: percent across the sky; y: percent above the horizon (sin arc). p clamped 0..1. */
export function sunPosition(p: number): { x: number; y: number } {
  const t = clamp01(p);
  return { x: t * 100, y: Math.sin(Math.PI * t) * 100 };
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

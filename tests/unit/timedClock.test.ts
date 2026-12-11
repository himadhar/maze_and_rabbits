import { describe, expect, it } from 'vitest';
import {
  addTime,
  cutTime,
  isOver,
  newClock,
  progress,
  reached,
  sunPosition,
  tick,
} from '@/timed/clock';
import { skyMarkup, TIME_BONUS_LABEL } from '@/timed/sky';

describe('timed round clock', () => {
  it('starts a 60 s round', () => {
    expect(newClock()).toEqual({ elapsedMs: 0, roundMs: 60_000 });
  });

  it('reports progress against the current round length', () => {
    expect(progress({ elapsedMs: 0, roundMs: 60_000 })).toBe(0);
    expect(progress({ elapsedMs: 30_000, roundMs: 60_000 })).toBeCloseTo(0.5);
    expect(progress({ elapsedMs: 32_500, roundMs: 65_000 })).toBeCloseTo(0.5);
    expect(progress({ elapsedMs: 70_000, roundMs: 60_000 })).toBe(1);
  });

  it('ticks forward and never past the end', () => {
    const c = newClock();
    expect(tick(c, 250)).toBe(250);
    expect(c.elapsedMs).toBe(250);
    expect(tick(c, 600_000)).toBe(60_000 - 250);
    expect(c.elapsedMs).toBe(c.roundMs);
    expect(isOver(c)).toBe(true);
    expect(tick(c, 100)).toBe(0);
    expect(c.elapsedMs).toBe(60_000);
  });

  it('treats a broken time step as no time', () => {
    const c = newClock();
    tick(c, 1_000);
    for (const dt of [NaN, Infinity, -Infinity, -5]) {
      expect(tick(c, dt)).toBe(0);
      expect(c.elapsedMs).toBe(1_000);
    }
  });

  it('adds 5 s up to the 90 s cap', () => {
    const c = newClock();
    for (let i = 0; i < 6; i += 1) expect(addTime(c)).toBe(true);
    expect(c.roundMs).toBe(90_000);
    expect(addTime(c)).toBe(false);
    expect(c.roundMs).toBe(90_000);

    const near = { elapsedMs: 0, roundMs: 88_000 };
    expect(addTime(near)).toBe(true);
    expect(near.roundMs).toBe(90_000);
  });

  it('takes 5 s off but never below the time played', () => {
    const fresh = newClock();
    expect(cutTime(fresh)).toBe(false);
    expect(fresh.roundMs).toBe(55_000);

    const late = { elapsedMs: 57_000, roundMs: 60_000 };
    expect(cutTime(late)).toBe(true);
    expect(late.roundMs).toBe(57_000);
  });

  it('counts every Nth', () => {
    expect(reached(0, 10)).toBe(false);
    expect(reached(9, 10)).toBe(false);
    expect(reached(10, 10)).toBe(true);
    expect(reached(11, 10)).toBe(false);
    expect(reached(20, 10)).toBe(true);
    expect(reached(3, 3)).toBe(true);
  });

  it('moves the sun across the sky', () => {
    const near = (p: number, x: number, y: number): void => {
      const pos = sunPosition(p);
      expect(pos.x).toBeCloseTo(x);
      expect(pos.y).toBeCloseTo(y);
    };
    near(0, 0, 0);
    near(0.5, 50, 100);
    near(1, 100, 0);
    near(-1, 0, 0);
    near(2, 100, 0);
  });

  it('labels the time bonus without a countdown', () => {
    expect(TIME_BONUS_LABEL).toBe('+5s ☀︎');
    const html = skyMarkup();
    expect(html.match(/data-timed-sky/g)).toHaveLength(1);
    expect(html.match(/data-timed-sun/g)).toHaveLength(1);
    expect(html).not.toContain('timed-pop');
    expect(html).not.toMatch(/\d/);
  });
});

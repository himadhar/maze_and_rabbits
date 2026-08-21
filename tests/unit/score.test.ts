import { describe, expect, it } from 'vitest';
import { SCORE } from '@/game/config/constants';
import { ScoreRun, completionPoints, isFastRescue, rescuePoints } from '@/game/scoring/score';

describe('rescue scoring', () => {
  it('awards 100 for a normal rabbit and 200 for a cleaned dirty rabbit', () => {
    expect(rescuePoints('normal', 1000, 5000)).toBe(SCORE.normal);
    expect(rescuePoints('cleaned', 1000, 5000)).toBe(SCORE.dirty);
  });

  it('adds +50 when collected within 50% of visible duration, inclusive', () => {
    expect(isFastRescue(2500, 5000)).toBe(true);
    expect(isFastRescue(2499, 5000)).toBe(false);
    expect(rescuePoints('normal', 2500, 4000)).toBe(SCORE.normal + SCORE.fastRescue);
    expect(rescuePoints('cleaned', 1000, 4000)).toBe(SCORE.dirty);
  });
});

describe('level completion scoring', () => {
  it('awards +500, plus +250 only when no safe rabbit hid', () => {
    expect(completionPoints(false)).toBe(SCORE.levelComplete);
    expect(completionPoints(true)).toBe(SCORE.levelComplete + SCORE.perfect);
  });
});

describe('ScoreRun', () => {
  it('accumulates rescues, ignores danger hides, and applies completion once', () => {
    const run = new ScoreRun();
    run.tick(1200);
    expect(run.rescue('normal', 4000, 5000)).toBe(150);
    run.miss('danger');
    expect(run.perfect).toBe(true);
    expect(run.complete()).toBe(750);
    expect(run.complete()).toBe(0);
    expect(run.score).toBe(900);
    expect(run.elapsedMs).toBe(1200);
  });

  it('treats a safe hide as a miss that blocks the perfect bonus', () => {
    const run = new ScoreRun();
    run.miss('dirty');
    run.rescue('cleaned', 100, 5000);
    expect(run.perfect).toBe(false);
    expect(run.complete()).toBe(500);
    expect(run.score).toBe(700);
  });

  it('resets score, misses, and elapsed time for a new attempt', () => {
    const run = new ScoreRun();
    run.tick(800);
    run.miss('normal');
    run.rescue('normal', 5000, 5000);
    run.complete();
    run.reset();

    expect(run.score).toBe(0);
    expect(run.perfect).toBe(true);
    expect(run.elapsedMs).toBe(0);
    expect(run.complete()).toBe(750);
  });
});

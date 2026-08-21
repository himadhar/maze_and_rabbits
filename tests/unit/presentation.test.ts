import { describe, expect, it } from 'vitest';
import {
  RABBIT_HIDE_MS,
  completeFx,
  diffPresentationCues,
  emptySnapshot,
  fxBudget,
  playerCelebrateScale,
  rabbitHideTransform,
  type PresentationSnapshot,
} from '@/game/views/presentation';

function snap(overrides: Partial<PresentationSnapshot> = {}): PresentationSnapshot {
  return { ...emptySnapshot(), ...overrides };
}

describe('diffPresentationCues', () => {
  it('emits spawn when a rabbit appears', () => {
    const cues = diffPresentationCues(
      snap(),
      snap({
        rabbits: [{ id: 1, kind: 'normal', x: 48, y: 96, urgent: false }],
      }),
    );
    expect(cues).toEqual([{ type: 'spawn', kind: 'normal', x: 48, y: 96 }]);
  });

  it('emits collect when the rabbit disappears and the basket increases', () => {
    const cues = diffPresentationCues(
      snap({
        rabbits: [{ id: 2, kind: 'cleaned', x: 10, y: 20, urgent: false }],
        collected: 1,
      }),
      snap({ collected: 2 }),
    );
    expect(cues).toEqual([{ type: 'collect', id: 2, x: 10, y: 20 }]);
  });

  it('emits hide with the rabbit id when it disappears without a collection', () => {
    const cues = diffPresentationCues(
      snap({
        rabbits: [{ id: 3, kind: 'danger', x: 5, y: 6, urgent: true }],
      }),
      snap(),
    );
    expect(cues).toEqual([{ type: 'hide', id: 3, x: 5, y: 6 }]);
  });

  it('emits clean when a dirty rabbit becomes cleaned', () => {
    const cues = diffPresentationCues(
      snap({ rabbits: [{ id: 4, kind: 'dirty', x: 1, y: 2, urgent: false }] }),
      snap({ rabbits: [{ id: 4, kind: 'cleaned', x: 1, y: 2, urgent: false }] }),
    );
    expect(cues).toEqual([{ type: 'clean', x: 1, y: 2 }]);
  });

  it('emits danger then skips hide when the run fails on collision', () => {
    const cues = diffPresentationCues(
      snap({ rabbits: [{ id: 5, kind: 'danger', x: 8, y: 9, urgent: false }] }),
      snap({
        rabbits: [{ id: 5, kind: 'danger', x: 8, y: 9, urgent: false }],
        isGameOver: true,
      }),
    );
    expect(cues).toEqual([{ type: 'danger', x: 8, y: 9 }]);
  });

  it('emits warning once when a rabbit becomes urgent', () => {
    const cues = diffPresentationCues(
      snap({ rabbits: [{ id: 6, kind: 'normal', x: 0, y: 0, urgent: false }] }),
      snap({ rabbits: [{ id: 6, kind: 'normal', x: 0, y: 0, urgent: true }] }),
    );
    expect(cues).toEqual([{ type: 'warning' }]);
  });

  it('emits complete when the level finishes', () => {
    const cues = diffPresentationCues(
      snap({ collected: 5 }),
      snap({ collected: 5, isComplete: true }),
    );
    expect(cues).toEqual([{ type: 'complete', finale: false }]);
  });

  it('marks Level 10 completion as a finale celebration', () => {
    const cues = diffPresentationCues(
      snap({ collected: 15 }),
      snap({ collected: 15, isComplete: true, isFinale: true }),
    );
    expect(cues).toEqual([{ type: 'complete', finale: true }]);
  });

  it('emits spawn for a second rabbit without treating the first as hidden', () => {
    const cues = diffPresentationCues(
      snap({ rabbits: [{ id: 1, kind: 'normal', x: 1, y: 1, urgent: false }] }),
      snap({
        rabbits: [
          { id: 1, kind: 'normal', x: 1, y: 1, urgent: false },
          { id: 2, kind: 'dirty', x: 8, y: 8, urgent: false },
        ],
      }),
    );
    expect(cues).toEqual([{ type: 'spawn', kind: 'dirty', x: 8, y: 8 }]);
  });
});

describe('rabbit hide presentation', () => {
  it('uses a short readable hide instead of a one-frame pop', () => {
    expect(RABBIT_HIDE_MS).toBeGreaterThanOrEqual(400);
    expect(RABBIT_HIDE_MS).toBeLessThanOrEqual(500);

    const start = rabbitHideTransform(0);
    const mid = rabbitHideTransform(RABBIT_HIDE_MS / 2);
    const end = rabbitHideTransform(RABBIT_HIDE_MS);

    expect(start.done).toBe(false);
    expect(start.scaleY).toBeGreaterThan(0.8);
    expect(mid.scaleY).toBeLessThan(start.scaleY);
    expect(mid.sunk).toBeGreaterThan(start.sunk);
    expect(end.done).toBe(true);
    expect(end.scaleY).toBeLessThan(0.2);
  });

  it('keeps the hide frozen when elapsed time does not advance', () => {
    const a = rabbitHideTransform(120);
    const b = rabbitHideTransform(120);
    expect(b).toEqual(a);
  });
});

describe('finale celebration helpers', () => {
  it('makes Level 10 bigger than a normal level-complete burst', () => {
    const normal = completeFx(false, false);
    const finale = completeFx(true, true);
    expect(finale.confetti).toBeGreaterThan(normal.confetti);
    expect(finale.flowers).toBeGreaterThan(0);
    expect(finale.extraRabbits).toBeGreaterThanOrEqual(3);
    expect(playerCelebrateScale(true)).toBeGreaterThan(playerCelebrateScale(false));
  });

  it('keeps extra rabbits on a reduced particle budget', () => {
    const full = completeFx(true, true, 'full');
    const reduced = completeFx(true, true, 'reduced');
    expect(fxBudget(320, false)).toBe('reduced');
    expect(fxBudget(388, false)).toBe('reduced');
    expect(fxBudget(412, false)).toBe('reduced');
    expect(fxBudget(720, false)).toBe('full');
    expect(fxBudget(720, true)).toBe('reduced');
    expect(reduced.confetti).toBeLessThan(full.confetti);
    expect(reduced.sparkle).toBeLessThan(full.sparkle);
    expect(reduced.extraRabbits).toBe(full.extraRabbits);
  });
});

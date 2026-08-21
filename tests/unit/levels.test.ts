import { describe, expect, it } from 'vitest';
import { PLAYER_SPEED_CAP } from '@/game/config/constants';
import { LEVELS, getLevelConfig } from '@/game/config/levels';

describe('level configuration', () => {
  it('loads every level from configuration instead of scene logic', () => {
    expect(LEVELS).toHaveLength(10);
    expect(getLevelConfig(1).playerSpeed).toBe(120);
    expect(getLevelConfig(10).playerSpeed).toBeLessThanOrEqual(PLAYER_SPEED_CAP);
    expect(getLevelConfig(2).dangerProbability).toBeGreaterThan(0);
    expect(getLevelConfig(1).mazeId).toBe('maze-a');
  });

  it('keeps v0.4 longer visibility and 2–3 simultaneous rabbits on every level', () => {
    expect(getLevelConfig(1).rabbitVisibleMs).toBe(6200);
    expect(getLevelConfig(10).rabbitVisibleMs).toBe(4000);
    for (const level of LEVELS) {
      expect(level.minActiveRabbits).toBe(2);
      expect(level.maxActiveRabbits).toBe(3);
    }
  });
});

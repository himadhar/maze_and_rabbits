import { describe, expect, it } from 'vitest';
import { PLAYER_RADIUS, TILE_SIZE } from '@/game/config/constants';
import { moveWithCollision, overlapsWall } from '@/game/maze/collision';
import { MAZE_A } from '@/game/maze/mazeA';

describe('moveWithCollision', () => {
  const start = MAZE_A.playerStartWorld();

  it('starts the player on a path that does not overlap a wall', () => {
    expect(overlapsWall(start.x, start.y, PLAYER_RADIUS, MAZE_A)).toBe(false);
  });

  it('stops the player against the left outer wall', () => {
    const next = moveWithCollision(start, PLAYER_RADIUS, { x: -200, y: 0 }, 1, MAZE_A);

    expect(next.x).toBe(TILE_SIZE + PLAYER_RADIUS);
    expect(next.y).toBe(start.y);
    expect(overlapsWall(next.x, next.y, PLAYER_RADIUS, MAZE_A)).toBe(false);
  });

  it('stops the player against the top outer wall', () => {
    const next = moveWithCollision(start, PLAYER_RADIUS, { x: 0, y: -200 }, 1, MAZE_A);

    expect(next.y).toBe(TILE_SIZE + PLAYER_RADIUS);
    expect(next.x).toBe(start.x);
  });

  it('allows movement along an open corridor', () => {
    const next = moveWithCollision(start, PLAYER_RADIUS, { x: 120, y: 0 }, 0.25, MAZE_A);

    expect(next.x).toBe(start.x + 30);
    expect(next.y).toBe(start.y);
  });

  it('does not enter an interior wall when moving down from a corridor', () => {
    const aboveWall = MAZE_A.tileToWorldCenter(2, 1);
    const next = moveWithCollision(aboveWall, PLAYER_RADIUS, { x: 0, y: 400 }, 1, MAZE_A);

    expect(MAZE_A.isWall(2, 2)).toBe(true);
    expect(next.y).toBeLessThanOrEqual(TILE_SIZE * 2 - PLAYER_RADIUS);
    expect(overlapsWall(next.x, next.y, PLAYER_RADIUS, MAZE_A)).toBe(false);
  });
});

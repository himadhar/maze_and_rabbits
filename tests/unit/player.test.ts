import { describe, expect, it } from 'vitest';
import { PLAYER_RADIUS, TILE_SIZE } from '@/game/config/constants';
import { getLevelConfig } from '@/game/config/levels';
import { Player } from '@/game/entities/Player';
import { InputManager } from '@/game/input/InputManager';
import { MAZE_A } from '@/game/maze/mazeA';

describe('Player', () => {
  it('moves at the configured logical speed while a direction is held', () => {
    const start = MAZE_A.playerStartWorld();
    const player = new Player(start.x, start.y, PLAYER_RADIUS, getLevelConfig(1).playerSpeed);
    const input = new InputManager();
    input.press('right');

    player.update(0.25, input, MAZE_A);

    expect(player.x).toBe(start.x + 30);
    expect(player.y).toBe(start.y);
  });

  it('does not walk through maze walls', () => {
    const start = MAZE_A.playerStartWorld();
    const player = new Player(start.x, start.y, PLAYER_RADIUS, 400);
    const input = new InputManager();
    input.press('left');

    player.update(1, input, MAZE_A);

    expect(player.x).toBe(TILE_SIZE + PLAYER_RADIUS);
    expect(player.y).toBe(start.y);
  });

  it('stays still when no direction is held', () => {
    const start = MAZE_A.playerStartWorld();
    const player = new Player(start.x, start.y, PLAYER_RADIUS, 120);
    const input = new InputManager();

    player.update(1, input, MAZE_A);

    expect(player.x).toBe(start.x);
    expect(player.y).toBe(start.y);
  });
});

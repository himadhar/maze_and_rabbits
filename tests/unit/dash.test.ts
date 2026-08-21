import { describe, expect, it } from 'vitest';
import { PLAYER_RADIUS } from '@/game/config/constants';
import { getLevelConfig } from '@/game/config/levels';
import { Player } from '@/game/entities/Player';
import { InputManager } from '@/game/input/InputManager';
import { corridorDashDestination } from '@/game/maze/dash';
import { MAZE_A } from '@/game/maze/mazeA';
import { GameplayController } from '@/game/gameplay/GameplayController';
import { RabbitManager } from '@/game/rabbits/RabbitManager';

describe('corridorDashDestination', () => {
  it('stops on the last open tile before a wall and does not turn', () => {
    const start = MAZE_A.playerStartWorld();
    const dest = corridorDashDestination(MAZE_A, start, { x: 1, y: 0 });

    expect(dest).toEqual(MAZE_A.tileToWorldCenter(13, 1));
    expect(MAZE_A.isWall(14, 1)).toBe(true);
  });

  it('returns null when the next tile is already a wall', () => {
    const againstWall = MAZE_A.tileToWorldCenter(1, 1);
    const dest = corridorDashDestination(MAZE_A, againstWall, { x: -1, y: 0 });

    expect(dest).toBeNull();
  });

  it('continues through open intersections in a straight line', () => {
    const atJunction = MAZE_A.tileToWorldCenter(1, 7);
    const dest = corridorDashDestination(MAZE_A, atJunction, { x: 1, y: 0 });

    expect(dest).toEqual(MAZE_A.tileToWorldCenter(5, 7));
  });
});

describe('corridor dash movement', () => {
  it('slides faster than walking toward the dash destination', () => {
    const start = MAZE_A.playerStartWorld();
    const player = new Player(start.x, start.y, PLAYER_RADIUS, getLevelConfig(1).playerSpeed);
    const dest = corridorDashDestination(MAZE_A, start, { x: 1, y: 0 })!;
    player.beginDash(dest, { x: 1, y: 0 });

    const walker = new Player(start.x, start.y, PLAYER_RADIUS, getLevelConfig(1).playerSpeed);
    const walkInput = new InputManager();
    walkInput.press('right');

    player.update(0.2, new InputManager(), MAZE_A);
    walker.update(0.2, walkInput, MAZE_A);

    expect(player.x).toBeGreaterThan(walker.x);
    expect(player.x).toBeCloseTo(start.x + getLevelConfig(1).playerSpeed * 2.5 * 0.2, 5);
    expect(player.y).toBe(start.y);
    expect(player.isDashing).toBe(true);
  });

  it('cancels the remainder of a dash when a different direction is pressed', () => {
    const start = MAZE_A.playerStartWorld();
    const player = new Player(start.x, start.y, PLAYER_RADIUS, 120);
    player.beginDash(MAZE_A.tileToWorldCenter(13, 1), { x: 1, y: 0 });
    player.update(0.1, new InputManager(), MAZE_A);
    const midX = player.x;

    const input = new InputManager();
    input.press('down');
    player.update(0.05, input, MAZE_A);

    expect(player.isDashing).toBe(false);
    expect(player.x).toBe(midX);
  });
});

describe('GameplayController dash', () => {
  it('starts a Shift dash and still collects a normal rabbit on the path', () => {
    const level = getLevelConfig(1);
    const start = MAZE_A.playerStartWorld();
    const player = new Player(start.x, start.y, PLAYER_RADIUS, level.playerSpeed);
    const rabbits = new RabbitManager(MAZE_A, {
      ...level,
      maxActiveRabbits: 1,
      minActiveRabbits: 1,
    });
    const input = new InputManager();
    const gameplay = new GameplayController(player, rabbits, MAZE_A, input, level);
    const onPath = MAZE_A.tileToWorldCenter(5, 1);
    rabbits.spawnAt('normal', onPath.x, onPath.y);

    input.press('right', { shift: true });
    for (let i = 0; i < 40; i += 1) {
      gameplay.update(0.05);
      if (rabbits.collected === 1) break;
    }

    expect(rabbits.collected).toBe(1);
    expect(player.x).toBeGreaterThan(start.x);
  });

  it('still Game Overs when a dash overlaps a danger rabbit', () => {
    const level = getLevelConfig(2);
    const start = MAZE_A.playerStartWorld();
    const player = new Player(start.x, start.y, PLAYER_RADIUS, level.playerSpeed);
    const rabbits = new RabbitManager(MAZE_A, {
      ...level,
      maxActiveRabbits: 1,
      minActiveRabbits: 1,
    });
    const input = new InputManager();
    const gameplay = new GameplayController(player, rabbits, MAZE_A, input, level);
    const onPath = MAZE_A.tileToWorldCenter(5, 1);
    rabbits.spawnAt('danger', onPath.x, onPath.y);

    input.press('right', { shift: true });
    for (let i = 0; i < 40; i += 1) {
      gameplay.update(0.05);
      if (rabbits.isGameOver) break;
    }

    expect(rabbits.isGameOver).toBe(true);
    expect(rabbits.collected).toBe(0);
  });

  it('does not auto-clean a dirty rabbit at the dash destination', () => {
    const level = getLevelConfig(1);
    const start = MAZE_A.playerStartWorld();
    const player = new Player(start.x, start.y, PLAYER_RADIUS, level.playerSpeed);
    const rabbits = new RabbitManager(MAZE_A, {
      ...level,
      maxActiveRabbits: 1,
      minActiveRabbits: 1,
      dirtyProbability: 1,
      normalProbability: 0,
    });
    const input = new InputManager();
    const gameplay = new GameplayController(player, rabbits, MAZE_A, input, level);
    const dest = corridorDashDestination(MAZE_A, start, { x: 1, y: 0 })!;
    rabbits.spawnAt('dirty', dest.x, dest.y);

    input.press('right', { shift: true });
    for (let i = 0; i < 50; i += 1) {
      gameplay.update(0.05);
      if (Math.abs(player.x - dest.x) < 1) break;
    }

    expect(player.x).toBeCloseTo(dest.x, 0);
    expect(rabbits.actives[0]?.kind).toBe('dirty');
    expect(rabbits.collected).toBe(0);
    expect(rabbits.isCleaning).toBe(false);
  });
});

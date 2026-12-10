import { describe, expect, it } from 'vitest';
import { MIN_SPAWN_TILE_DISTANCE, PLAYER_RADIUS } from '@/game/config/constants';
import { getLevelConfig } from '@/game/config/levels';
import { Player } from '@/game/entities/Player';
import { InputManager } from '@/game/input/InputManager';
import { MAZE_A } from '@/game/maze/mazeA';
import { getMaze } from '@/game/maze/registry';
import { GameplayController } from '@/game/gameplay/GameplayController';
import { pickRabbitKind } from '@/game/rabbits/kind';
import { RabbitManager } from '@/game/rabbits/RabbitManager';
import { tileDistance } from '@/game/rabbits/spawn';

function manager(overrides?: {
  random?: () => number;
  level?: number;
  rabbitsRequired?: number;
  rabbitVisibleMs?: number;
  spawnDelayMs?: number;
  normalProbability?: number;
  dirtyProbability?: number;
  dangerProbability?: number;
  minActiveRabbits?: number;
  maxActiveRabbits?: number;
}): RabbitManager {
  const level = getLevelConfig(overrides?.level ?? 1);
  return new RabbitManager(
    MAZE_A,
    {
      ...level,
      rabbitsRequired: overrides?.rabbitsRequired ?? level.rabbitsRequired,
      rabbitVisibleMs: overrides?.rabbitVisibleMs ?? level.rabbitVisibleMs,
      spawnDelayMs: overrides?.spawnDelayMs ?? level.spawnDelayMs,
      normalProbability: overrides?.normalProbability ?? level.normalProbability,
      dirtyProbability: overrides?.dirtyProbability ?? level.dirtyProbability,
      dangerProbability: overrides?.dangerProbability ?? 0,
      minActiveRabbits: overrides?.minActiveRabbits ?? 1,
      maxActiveRabbits: overrides?.maxActiveRabbits ?? 1,
    },
    overrides?.random ?? (() => 0),
  );
}

function playerAt(col: number, row: number): Player {
  const world = MAZE_A.tileToWorldCenter(col, row);
  return new Player(world.x, world.y, PLAYER_RADIUS, 120);
}

describe('pickRabbitKind', () => {
  it('selects a normal rabbit from the low end of the roll', () => {
    expect(
      pickRabbitKind(
        { normalProbability: 0.7, dirtyProbability: 0.3, dangerProbability: 0 },
        () => 0,
      ),
    ).toBe('normal');
  });

  it('selects a dirty rabbit from the middle of the roll', () => {
    expect(
      pickRabbitKind(
        { normalProbability: 0.65, dirtyProbability: 0.3, dangerProbability: 0.05 },
        () => 0.7,
      ),
    ).toBe('dirty');
  });

  it('selects a danger rabbit from the high end of the roll', () => {
    expect(
      pickRabbitKind(
        { normalProbability: 0.65, dirtyProbability: 0.3, dangerProbability: 0.05 },
        () => 0.999,
      ),
    ).toBe('danger');
  });

  it('never rolls danger when dangerProbability is 0', () => {
    expect(
      pickRabbitKind(
        { normalProbability: 0.7, dirtyProbability: 0.3, dangerProbability: 0 },
        () => 0.999,
      ),
    ).toBe('dirty');
  });
});

describe('RabbitManager', () => {
  it('spawns the first rabbit after the configured delay, not under the player', () => {
    const rabbits = manager({ spawnDelayMs: 1000, random: () => 0 });
    const player = playerAt(1, 1);

    rabbits.update(999, player, false);
    expect(rabbits.active).toBeNull();

    rabbits.update(1, player, false);
    expect(rabbits.active).not.toBeNull();
    expect(tileDistance(rabbits.active!, MAZE_A.playerStart)).toBeGreaterThanOrEqual(
      MIN_SPAWN_TILE_DISTANCE,
    );
    expect(rabbits.active?.remainingVisibleMs).toBe(getLevelConfig(1).rabbitVisibleMs);
  });

  it('hides a rabbit when its visibility timer elapses, then respawns after the delay', () => {
    const rabbits = manager({ spawnDelayMs: 200, rabbitVisibleMs: 400, random: () => 0 });
    const player = playerAt(1, 1);

    rabbits.update(200, player, false);
    expect(rabbits.active).not.toBeNull();

    rabbits.update(400, player, false);
    expect(rabbits.active).toBeNull();

    rabbits.update(200, player, false);
    expect(rabbits.active).not.toBeNull();
  });

  it('marks the rabbit urgent in the final 750ms', () => {
    const rabbits = manager({ spawnDelayMs: 0, rabbitVisibleMs: 800, random: () => 0 });
    const player = playerAt(1, 1);

    rabbits.update(0, player, false);
    expect(rabbits.active?.urgent).toBe(false);

    rabbits.update(50, player, false);
    expect(rabbits.active?.urgent).toBe(true);
  });

  it('collects a normal rabbit on overlap and increments the basket', () => {
    const rabbits = manager({
      spawnDelayMs: 0,
      normalProbability: 1,
      dirtyProbability: 0,
      random: () => 0,
    });
    const player = playerAt(1, 1);
    rabbits.update(0, player, false);
    const rabbit = rabbits.active!;

    player.x = rabbit.x;
    player.y = rabbit.y;
    rabbits.update(16, player, false);

    expect(rabbits.active).toBeNull();
    expect(rabbits.collected).toBe(1);
    expect(rabbits.required).toBe(5);
    expect(rabbits.score).toBe(150);
  });

  it('does not award a fast rescue after half the visible duration has passed', () => {
    const rabbits = manager({
      spawnDelayMs: 1000,
      rabbitVisibleMs: 1000,
      normalProbability: 1,
      dirtyProbability: 0,
    });
    const player = playerAt(1, 1);
    const world = MAZE_A.tileToWorldCenter(7, 7);
    rabbits.spawnAt('normal', world.x, world.y);
    rabbits.update(600, player, false);

    player.x = world.x;
    player.y = world.y;
    rabbits.update(16, player, false);

    expect(rabbits.collected).toBe(1);
    expect(rabbits.score).toBe(100);
  });

  it('awards 200 plus fast rescue for a dirty rabbit cleaned and collected quickly', () => {
    const rabbits = manager({
      spawnDelayMs: 1000,
      rabbitVisibleMs: 5000,
    });
    const player = playerAt(1, 1);
    rabbits.spawnAt('dirty', player.x, player.y);
    rabbits.update(16, player, true);
    rabbits.update(400, player, false);

    expect(rabbits.collected).toBe(1);
    expect(rabbits.score).toBe(250);
  });

  it('completes the level with +500 and a perfect bonus when no safe rabbit hid', () => {
    const rabbits = manager({
      rabbitsRequired: 1,
      spawnDelayMs: 1000,
    });
    const player = playerAt(1, 1);
    rabbits.spawnAt('normal', player.x, player.y);
    rabbits.update(16, player, false);

    expect(rabbits.isComplete).toBe(true);
    expect(rabbits.score).toBe(900);
    expect(rabbits.perfect).toBe(true);

    rabbits.update(1000, player, false);
    expect(rabbits.active).toBeNull();
    expect(rabbits.collected).toBe(1);
  });

  it('still awards a perfect bonus if only a danger rabbit hid', () => {
    const rabbits = manager({
      rabbitsRequired: 1,
      spawnDelayMs: 1000,
      rabbitVisibleMs: 200,
    });
    const player = playerAt(1, 1);
    const far = MAZE_A.tileToWorldCenter(13, 13);
    rabbits.spawnAt('danger', far.x, far.y);
    rabbits.update(200, player, false);
    expect(rabbits.active).toBeNull();

    rabbits.spawnAt('normal', player.x, player.y);
    rabbits.update(16, player, false);

    expect(rabbits.isComplete).toBe(true);
    expect(rabbits.perfect).toBe(true);
    expect(rabbits.score).toBe(900);
  });

  it('skips the perfect bonus after a safe rabbit hides', () => {
    const rabbits = manager({
      rabbitsRequired: 1,
      spawnDelayMs: 1000,
      rabbitVisibleMs: 200,
    });
    const player = playerAt(1, 1);
    const far = MAZE_A.tileToWorldCenter(13, 13);
    rabbits.spawnAt('normal', far.x, far.y);
    rabbits.update(200, player, false);

    rabbits.spawnAt('normal', player.x, player.y);
    rabbits.update(16, player, false);

    expect(rabbits.isComplete).toBe(true);
    expect(rabbits.perfect).toBe(false);
    expect(rabbits.score).toBe(650);
  });

  it('does not collect a dirty rabbit until CLEAN is pressed in range', () => {
    const rabbits = manager({
      spawnDelayMs: 0,
      normalProbability: 0,
      dirtyProbability: 1,
      random: () => 0,
    });
    const player = playerAt(1, 1);
    rabbits.update(0, player, false);
    const rabbit = rabbits.active!;
    player.x = rabbit.x;
    player.y = rabbit.y;

    rabbits.update(16, player, false);
    expect(rabbits.collected).toBe(0);
    expect(rabbits.active?.kind).toBe('dirty');

    rabbits.update(16, player, true);
    expect(rabbits.active?.kind).toBe('cleaned');
    expect(rabbits.isCleaning).toBe(true);
    expect(rabbits.collected).toBe(0);

    rabbits.update(400, player, false);
    expect(rabbits.isCleaning).toBe(false);
    expect(rabbits.collected).toBe(1);
    expect(rabbits.active).toBeNull();
  });

  it('ignores CLEAN when the player is not in range of a dirty rabbit', () => {
    const rabbits = manager({
      spawnDelayMs: 0,
      normalProbability: 0,
      dirtyProbability: 1,
      random: () => 0,
    });
    const player = playerAt(1, 1);
    rabbits.update(0, player, false);

    rabbits.update(16, player, true);
    expect(rabbits.active?.kind).toBe('dirty');
    expect(rabbits.isCleaning).toBe(false);
    expect(rabbits.collected).toBe(0);
  });

  it('spawns a two-black-ear danger rabbit at least 5 tiles from the player', () => {
    const rabbits = manager({
      spawnDelayMs: 0,
      normalProbability: 0,
      dirtyProbability: 0,
      dangerProbability: 1,
      random: () => 0,
    });
    const player = playerAt(1, 1);

    rabbits.update(0, player, false);

    expect(rabbits.active?.kind).toBe('danger');
    expect(
      tileDistance(rabbits.active!, MAZE_A.worldToTile(player.x, player.y)),
    ).toBeGreaterThanOrEqual(5);
  });

  it('does not clean or collect a danger rabbit', () => {
    const rabbits = manager({ spawnDelayMs: 1000 });
    const player = playerAt(1, 1);
    rabbits.spawnAt('danger', player.x, player.y);

    rabbits.update(16, player, true);

    expect(rabbits.active?.kind).toBe('danger');
    expect(rabbits.isCleaning).toBe(false);
    expect(rabbits.collected).toBe(0);
  });

  it('triggers Game Over once on danger collision and freezes the rabbit timer', () => {
    const rabbits = manager({ spawnDelayMs: 1000, rabbitVisibleMs: 4000 });
    const player = playerAt(1, 1);
    rabbits.spawnAt('danger', player.x, player.y);
    const remaining = rabbits.active!.remainingVisibleMs;

    rabbits.update(16, player, false);
    expect(rabbits.isGameOver).toBe(true);
    expect(rabbits.gameOver).toEqual({
      level: 1,
      collected: 0,
      required: 5,
      score: 0,
    });

    rabbits.update(500, player, false);
    expect(rabbits.isGameOver).toBe(true);
    expect(rabbits.active?.kind).toBe('danger');
    expect(rabbits.active?.remainingVisibleMs).toBe(remaining);
    expect(rabbits.collected).toBe(0);
  });

  it('reports the run score on Game Over without level-complete bonuses', () => {
    const rabbits = manager({ spawnDelayMs: 1000, rabbitsRequired: 5 });
    const player = playerAt(1, 1);
    rabbits.spawnAt('normal', player.x, player.y);
    rabbits.update(16, player, false);
    expect(rabbits.score).toBe(150);

    rabbits.spawnAt('danger', player.x, player.y);
    rabbits.update(16, player, false);

    expect(rabbits.isGameOver).toBe(true);
    expect(rabbits.gameOver?.score).toBe(150);
    expect(rabbits.isComplete).toBe(false);
  });

  it('resets the current level on retry without changing the required count', () => {
    const rabbits = manager({
      level: 2,
      spawnDelayMs: 1000,
      dangerProbability: 1,
      normalProbability: 0,
      dirtyProbability: 0,
    });
    const player = playerAt(1, 1);
    rabbits.spawnAt('danger', player.x, player.y);
    rabbits.update(16, player, false);
    expect(rabbits.isGameOver).toBe(true);
    expect(rabbits.required).toBe(7);

    rabbits.reset();

    expect(rabbits.isGameOver).toBe(false);
    expect(rabbits.active).toBeNull();
    expect(rabbits.collected).toBe(0);
    expect(rabbits.required).toBe(7);
    expect(rabbits.score).toBe(0);
    expect(rabbits.isComplete).toBe(false);
  });

  it('spawns 2 or 3 rabbits after the first delay, never sharing a node', () => {
    const two = manager({
      spawnDelayMs: 200,
      minActiveRabbits: 2,
      maxActiveRabbits: 3,
      random: () => 0,
    });
    const three = manager({
      spawnDelayMs: 200,
      minActiveRabbits: 2,
      maxActiveRabbits: 3,
      random: () => 0.99,
    });
    const player = playerAt(1, 1);

    two.update(200, player, false);
    three.update(200, player, false);

    expect(two.actives).toHaveLength(2);
    expect(three.actives).toHaveLength(3);
    const nodes = two.actives.map((rabbit) => `${rabbit.col},${rabbit.row}`);
    expect(new Set(nodes).size).toBe(nodes.length);
  });

  it('keeps other rabbit timers running while one dirty rabbit is being cleaned', () => {
    const rabbits = manager({
      spawnDelayMs: 1000,
      rabbitVisibleMs: 4000,
      minActiveRabbits: 2,
      maxActiveRabbits: 2,
    });
    const player = playerAt(1, 1);
    const dirty = MAZE_A.tileToWorldCenter(3, 1);
    const other = MAZE_A.tileToWorldCenter(13, 1);
    rabbits.spawnAt('dirty', dirty.x, dirty.y);
    rabbits.spawnAt('normal', other.x, other.y);
    const otherRemaining = rabbits.actives.find(
      (rabbit) => rabbit.kind === 'normal',
    )!.remainingVisibleMs;

    player.x = dirty.x;
    player.y = dirty.y;
    rabbits.update(16, player, true);
    expect(rabbits.isCleaning).toBe(true);

    rabbits.update(200, player, false);
    const stillVisible = rabbits.actives.find((rabbit) => rabbit.kind === 'normal');
    expect(stillVisible).toBeDefined();
    expect(stillVisible!.remainingVisibleMs).toBe(otherRemaining - 216);
  });

  it('caps collectible actives at remaining rescues and may fill extra slots with danger', () => {
    const rabbits = manager({
      spawnDelayMs: 0,
      rabbitsRequired: 1,
      minActiveRabbits: 3,
      maxActiveRabbits: 3,
      dangerProbability: 1,
      normalProbability: 0,
      dirtyProbability: 0,
      random: () => 0,
    });
    const player = playerAt(1, 1);
    rabbits.update(0, player, false);

    expect(rabbits.actives.length).toBeGreaterThanOrEqual(1);
    expect(rabbits.actives.filter((rabbit) => rabbit.kind !== 'danger').length).toBeLessThanOrEqual(
      1,
    );
  });

  it('refills to 2 after a collect once the spawn delay elapses', () => {
    const rabbits = manager({
      spawnDelayMs: 200,
      rabbitsRequired: 5,
      minActiveRabbits: 2,
      maxActiveRabbits: 2,
      dirtyProbability: 0,
    });
    const start = playerAt(1, 1);
    rabbits.update(200, start, false);
    expect(rabbits.actives).toHaveLength(2);

    const target = rabbits.actives[0]!;
    start.x = target.x;
    start.y = target.y;
    rabbits.update(16, start, false);
    expect(rabbits.collected).toBe(1);
    expect(rabbits.actives).toHaveLength(1);

    const away = playerAt(1, 1);
    rabbits.update(200, away, false);
    expect(rabbits.actives).toHaveLength(2);
    const nodes = rabbits.actives.map((rabbit) => `${rabbit.col},${rabbit.row}`);
    expect(new Set(nodes).size).toBe(nodes.length);
  });

  it('may stay on one rabbit only when a single collectible remains', () => {
    const rabbits = manager({
      spawnDelayMs: 0,
      rabbitsRequired: 2,
      minActiveRabbits: 2,
      maxActiveRabbits: 3,
      dirtyProbability: 0,
    });
    const start = playerAt(1, 1);
    rabbits.update(0, start, false);
    expect(rabbits.actives).toHaveLength(2);

    const target = rabbits.actives[0]!;
    start.x = target.x;
    start.y = target.y;
    rabbits.update(16, start, false);
    expect(rabbits.collected).toBe(1);
    expect(rabbits.actives.filter((rabbit) => rabbit.kind !== 'danger')).toHaveLength(1);

    const away = playerAt(1, 1);
    rabbits.update(500, away, false);
    expect(rabbits.actives.filter((rabbit) => rabbit.kind !== 'danger')).toHaveLength(1);
  });
});

describe('GameplayController', () => {
  it('routes SPACE/CLEAN through consumeCleanPressed and freezes movement while cleaning', () => {
    const level = getLevelConfig(1);
    const rabbits = manager({
      spawnDelayMs: 0,
      normalProbability: 0,
      dirtyProbability: 1,
      random: () => 0,
    });
    const player = playerAt(1, 1);
    const input = new InputManager();
    const gameplay = new GameplayController(player, rabbits, MAZE_A, input, level);

    gameplay.update(0);
    const rabbit = rabbits.active!;
    player.x = rabbit.x;
    player.y = rabbit.y;

    input.press('right');
    input.press('clean');
    gameplay.update(0.016);

    expect(rabbits.isCleaning).toBe(true);
    expect(rabbits.active?.kind).toBe('cleaned');
    const xDuringClean = player.x;

    gameplay.update(0.2);
    expect(player.x).toBe(xDuringClean);
    expect(input.consumeCleanPressed()).toBe(false);
  });

  it('pauses like a freeze: movement, rabbit timers, spawn timers, and the level timer stop', () => {
    const rabbits = manager({
      spawnDelayMs: 1000,
      rabbitVisibleMs: 5000,
    });
    const player = playerAt(3, 1);
    const startX = player.x;
    const input = new InputManager();
    const gameplay = new GameplayController(player, rabbits, MAZE_A, input, getLevelConfig(1));

    rabbits.spawnAt('normal', player.x + 96, player.y);
    const visible = rabbits.active?.remainingVisibleMs ?? 0;
    const elapsed = rabbits.elapsedMs;
    input.press('right');
    gameplay.pause();
    gameplay.update(0.25);

    expect(gameplay.isFrozen).toBe(true);
    expect(gameplay.isPaused).toBe(true);
    expect(player.x).toBe(startX);
    expect(rabbits.active?.remainingVisibleMs).toBe(visible);
    expect(rabbits.elapsedMs).toBe(elapsed);

    gameplay.resume();
    gameplay.update(0.25);
    expect(gameplay.isPaused).toBe(false);
    expect(player.x).toBeGreaterThan(startX);
    expect(rabbits.active?.remainingVisibleMs).toBeLessThan(visible);
    expect(rabbits.elapsedMs).toBeGreaterThan(elapsed);
  });

  it('freezes the player after a danger hit and retry restarts the current level', () => {
    const rabbits = manager({
      level: 2,
      spawnDelayMs: 1000,
      rabbitsRequired: 7,
    });
    const player = playerAt(3, 1);
    const startX = player.x;
    const input = new InputManager();
    const gameplay = new GameplayController(player, rabbits, MAZE_A, input, getLevelConfig(2));

    rabbits.spawnAt('danger', player.x, player.y);
    input.press('right');
    gameplay.update(0.016);

    expect(rabbits.isGameOver).toBe(true);
    const frozenX = player.x;
    gameplay.update(0.2);
    expect(player.x).toBe(frozenX);
    expect(player.x).toBe(startX);

    gameplay.restart();
    expect(rabbits.isGameOver).toBe(false);
    expect(rabbits.collected).toBe(0);
    expect(rabbits.required).toBe(7);
    expect(player.x).toBe(MAZE_A.playerStartWorld().x);
    expect(player.y).toBe(MAZE_A.playerStartWorld().y);
  });

  it('freezes on complete, loads the next LevelConfig, and retry keeps the prior session score', () => {
    const rabbits = manager({
      rabbitsRequired: 1,
      spawnDelayMs: 1000,
    });
    const player = playerAt(1, 1);
    const input = new InputManager();
    const gameplay = new GameplayController(player, rabbits, MAZE_A, input, getLevelConfig(1));

    rabbits.spawnAt('normal', player.x, player.y);
    input.press('right');
    gameplay.update(0.016);

    expect(rabbits.isComplete).toBe(true);
    expect(gameplay.score).toBe(900);
    const frozenX = player.x;
    gameplay.update(0.2);
    expect(player.x).toBe(frozenX);

    gameplay.advance(getLevelConfig(2));
    expect(gameplay.level).toBe(2);
    expect(player.speed).toBe(135);
    expect(rabbits.required).toBe(7);
    expect(rabbits.collected).toBe(0);
    expect(rabbits.isComplete).toBe(false);
    expect(gameplay.score).toBe(900);
    expect(player.x).toBe(MAZE_A.playerStartWorld().x);

    rabbits.spawnAt('danger', player.x, player.y);
    gameplay.update(0.016);
    expect(rabbits.isGameOver).toBe(true);

    gameplay.restart();
    expect(rabbits.isGameOver).toBe(false);
    expect(rabbits.required).toBe(7);
    expect(gameplay.score).toBe(900);
    expect(gameplay.level).toBe(2);
  });

  it('switches to the next level maze on advance and keeps it on retry', () => {
    const rabbits = manager({ rabbitsRequired: 1, spawnDelayMs: 1000 });
    const player = playerAt(1, 1);
    const input = new InputManager();
    const gameplay = new GameplayController(player, rabbits, MAZE_A, input, getLevelConfig(2));

    gameplay.advance(getLevelConfig(3));
    expect(gameplay.maze).toBe(getMaze('maze-b'));
    expect(player.x).toBe(getMaze('maze-b').playerStartWorld().x);

    gameplay.restart();
    expect(gameplay.maze).toBe(getMaze('maze-b'));

    // Rabbits spawn on the new maze's nodes, not Maze A's.
    for (let i = 0; i < 30; i += 1) gameplay.update(0.05);
    const nodes = getMaze('maze-b').spawnNodes;
    expect(rabbits.actives.length).toBeGreaterThan(0);
    for (const rabbit of rabbits.actives) {
      expect(nodes.some((node) => node.col === rabbit.col && node.row === rabbit.row)).toBe(true);
    }
  });
});

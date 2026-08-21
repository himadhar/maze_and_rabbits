import { describe, expect, it } from 'vitest';
import { MIN_DANGER_SPAWN_TILE_DISTANCE, MIN_SPAWN_TILE_DISTANCE } from '@/game/config/constants';
import { MAZE_A } from '@/game/maze/mazeA';
import { chooseSpawnNode, minSpawnDistanceForKind } from '@/game/rabbits/spawn';

describe('maze spawn nodes', () => {
  it('lists path tiles that are not the player start', () => {
    expect(MAZE_A.spawnNodes.length).toBeGreaterThanOrEqual(8);

    for (const node of MAZE_A.spawnNodes) {
      expect(MAZE_A.isPath(node.col, node.row)).toBe(true);
      expect(node).not.toEqual(MAZE_A.playerStart);
    }
  });
});

describe('chooseSpawnNode', () => {
  const nodes = [
    { col: 1, row: 1 },
    { col: 13, row: 1 },
    { col: 1, row: 13 },
    { col: 13, row: 13 },
  ];

  it('does not spawn on or beside the player, and avoids the last node', () => {
    const chosen = chooseSpawnNode({
      nodes,
      player: { col: 1, row: 1 },
      lastNode: { col: 13, row: 1 },
      occupied: [],
      minTileDistance: 3,
      random: () => 0,
    });

    expect(chosen).toEqual({ col: 1, row: 13 });
  });

  it('does not spawn on an occupied node', () => {
    const chosen = chooseSpawnNode({
      nodes,
      player: { col: 7, row: 7 },
      lastNode: null,
      occupied: [{ col: 1, row: 1 }],
      minTileDistance: 3,
      random: () => 0,
    });

    expect(chosen).not.toEqual({ col: 1, row: 1 });
    expect(chosen).toEqual({ col: 13, row: 1 });
  });

  it('falls back to a distant node when every preferred node is excluded', () => {
    const chosen = chooseSpawnNode({
      nodes: [
        { col: 2, row: 1 },
        { col: 13, row: 13 },
      ],
      player: { col: 1, row: 1 },
      lastNode: { col: 13, row: 13 },
      occupied: [],
      minTileDistance: 3,
      random: () => 0,
    });

    expect(chosen).toEqual({ col: 13, row: 13 });
  });

  it('keeps danger rabbits at least 5 tiles away from the player', () => {
    const chosen = chooseSpawnNode({
      nodes: [
        { col: 4, row: 1 },
        { col: 13, row: 1 },
      ],
      player: { col: 1, row: 1 },
      lastNode: null,
      occupied: [],
      minTileDistance: MIN_DANGER_SPAWN_TILE_DISTANCE,
      random: () => 0,
    });

    expect(minSpawnDistanceForKind('danger')).toBe(5);
    expect(minSpawnDistanceForKind('normal')).toBe(MIN_SPAWN_TILE_DISTANCE);
    expect(chosen).toEqual({ col: 13, row: 1 });
  });
});

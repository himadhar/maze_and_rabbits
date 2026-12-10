import { describe, expect, it } from 'vitest';
import { MAZE_TILES, TILE_SIZE } from '@/game/config/constants';
import { Maze, parseMazeGrid } from '@/game/maze/Maze';
import { MAZE_A } from '@/game/maze/mazeA';
import { MAZES, getMaze } from '@/game/maze/registry';
import { LEVELS } from '@/game/config/levels';
import { MIN_DANGER_SPAWN_TILE_DISTANCE } from '@/game/config/constants';
import { tileDistance } from '@/game/rabbits/spawn';
import type { TileCoord } from '@/game/maze/types';

const DELTAS = [
  { col: 1, row: 0 },
  { col: -1, row: 0 },
  { col: 0, row: 1 },
  { col: 0, row: -1 },
];

function pathTiles(maze: Maze): TileCoord[] {
  const tiles: TileCoord[] = [];
  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      if (maze.isPath(col, row)) tiles.push({ col, row });
    }
  }
  return tiles;
}

function reachable(maze: Maze, from: TileCoord, blocked?: TileCoord): Set<string> {
  const seen = new Set<string>([`${from.col},${from.row}`]);
  const queue = [{ ...from }];
  while (queue.length > 0) {
    const current = queue.pop()!;
    for (const delta of DELTAS) {
      const next = {
        col: current.col + delta.col,
        row: current.row + delta.row,
      };
      const key = `${next.col},${next.row}`;
      if (seen.has(key) || !maze.isPath(next.col, next.row)) continue;
      if (blocked && blocked.col === next.col && blocked.row === next.row) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return seen;
}

describe('Maze', () => {
  it('is a 15x15 grid with a path at the player start', () => {
    expect(MAZE_A.rows).toBe(MAZE_TILES);
    expect(MAZE_A.cols).toBe(MAZE_TILES);
    expect(MAZE_A.isPath(MAZE_A.playerStart.col, MAZE_A.playerStart.row)).toBe(true);
  });

  it('treats the outer border as walls', () => {
    expect(MAZE_A.isWall(0, 0)).toBe(true);
    expect(MAZE_A.isWall(14, 7)).toBe(true);
    expect(MAZE_A.isWall(7, 0)).toBe(true);
    expect(MAZE_A.isWall(3, 1)).toBe(false);
  });

  it('converts tiles to fixed logical world centers', () => {
    expect(MAZE_A.tileToWorldCenter(1, 1)).toEqual({
      x: TILE_SIZE + TILE_SIZE / 2,
      y: TILE_SIZE + TILE_SIZE / 2,
    });
  });

  it('converts world coordinates back to tiles', () => {
    expect(MAZE_A.worldToTile(72, 72)).toEqual({ col: 1, row: 1 });
    expect(MAZE_A.worldToTile(0, 0)).toEqual({ col: 0, row: 0 });
  });

  it('treats out-of-bounds tiles as walls', () => {
    expect(MAZE_A.isWall(-1, 1)).toBe(true);
    expect(MAZE_A.isWall(15, 1)).toBe(true);
  });

  it('rejects grids that are not 15x15', () => {
    expect(
      () =>
        new Maze({
          id: 'bad',
          tiles: parseMazeGrid(['#.#', '#.#']),
          playerStart: { col: 1, row: 0 },
          spawnNodes: [{ col: 2, row: 0 }],
        }),
    ).toThrow(/15/);
  });
});

describe.each(MAZES.map((maze) => [maze.id, maze] as const))('%s', (_id, maze) => {
  it('has a walled border', () => {
    for (let i = 0; i < MAZE_TILES; i += 1) {
      expect(maze.isWall(i, 0)).toBe(true);
      expect(maze.isWall(i, MAZE_TILES - 1)).toBe(true);
      expect(maze.isWall(0, i)).toBe(true);
      expect(maze.isWall(MAZE_TILES - 1, i)).toBe(true);
    }
  });

  it('keeps every path tile reachable from the start', () => {
    expect(reachable(maze, maze.playerStart).size).toBe(pathTiles(maze).length);
  });

  it('has single-tile corridors with no open 2x2 areas', () => {
    for (let row = 0; row < maze.rows - 1; row += 1) {
      for (let col = 0; col < maze.cols - 1; col += 1) {
        const open =
          maze.isPath(col, row) &&
          maze.isPath(col + 1, row) &&
          maze.isPath(col, row + 1) &&
          maze.isPath(col + 1, row + 1);
        expect(open, `open block at ${col},${row}`).toBe(false);
      }
    }
  });

  it('never places a spawn node on a chokepoint a danger rabbit could seal off', () => {
    const total = pathTiles(maze).length;
    for (const node of maze.spawnNodes) {
      expect(reachable(maze, maze.playerStart, node).size, `${node.col},${node.row}`).toBe(
        total - 1,
      );
    }
  });

  it('has distinct spawn nodes, enough of them far from the start for danger spawns', () => {
    const keys = new Set(maze.spawnNodes.map((node) => `${node.col},${node.row}`));
    expect(keys.size).toBe(maze.spawnNodes.length);
    const far = maze.spawnNodes.filter(
      (node) => tileDistance(node, maze.playerStart) >= MIN_DANGER_SPAWN_TILE_DISTANCE,
    );
    expect(far.length).toBeGreaterThanOrEqual(4);
  });
});

describe('maze registry', () => {
  it('resolves the maze for every level', () => {
    for (const level of LEVELS) {
      expect(getMaze(level.mazeId).id).toBe(level.mazeId);
    }
  });

  it('uses six distinct layouts following the PRD reuse plan', () => {
    expect(LEVELS.map((level) => level.mazeId)).toEqual([
      'maze-a',
      'maze-a',
      'maze-b',
      'maze-c',
      'maze-c',
      'maze-d',
      'maze-e',
      'maze-e',
      'maze-f',
      'maze-f',
    ]);
    const layouts = new Set(MAZES.map((maze) => JSON.stringify(maze.tiles)));
    expect(layouts.size).toBe(6);
  });

  it('throws on an unknown maze id', () => {
    expect(() => getMaze('maze-z')).toThrow(/maze-z/);
  });
});

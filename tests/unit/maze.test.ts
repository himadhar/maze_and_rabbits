import { describe, expect, it } from 'vitest';
import { MAZE_TILES, TILE_SIZE } from '@/game/config/constants';
import { Maze, parseMazeGrid } from '@/game/maze/Maze';
import { MAZE_A } from '@/game/maze/mazeA';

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

  it('keeps every path tile reachable from the start', () => {
    const start = MAZE_A.playerStart;
    const seen = new Set<string>([`${start.col},${start.row}`]);
    const queue = [{ ...start }];
    const deltas = [
      { col: 1, row: 0 },
      { col: -1, row: 0 },
      { col: 0, row: 1 },
      { col: 0, row: -1 },
    ];

    while (queue.length > 0) {
      const current = queue.pop()!;
      for (const delta of deltas) {
        const next = { col: current.col + delta.col, row: current.row + delta.row };
        const key = `${next.col},${next.row}`;
        if (seen.has(key) || !MAZE_A.isPath(next.col, next.row)) continue;
        seen.add(key);
        queue.push(next);
      }
    }

    let pathTiles = 0;
    for (let row = 0; row < MAZE_A.rows; row += 1) {
      for (let col = 0; col < MAZE_A.cols; col += 1) {
        if (MAZE_A.isPath(col, row)) pathTiles += 1;
      }
    }

    expect(seen.size).toBe(pathTiles);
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

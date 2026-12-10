import { Maze, parseMazeGrid } from './Maze';

// Level 3 — Sunny Meadow. Symmetric, low complexity: one more step up from Maze A.
const MAZE_B_ROWS = [
  '###############',
  '#.............#',
  '#.###.#.#.###.#',
  '#...#.#.#.#...#',
  '#.#.#.#.#.#.#.#',
  '#.#...#.#...#.#',
  '#.#.###.###.#.#',
  '#...#.....#...#',
  '#.###.#.#.###.#',
  '#.....#.#.....#',
  '#######.#######',
  '#.............#',
  '#.#.#.###.#.#.#',
  '#.............#',
  '###############',
];

export const MAZE_B = new Maze({
  id: 'maze-b',
  tiles: parseMazeGrid(MAZE_B_ROWS),
  playerStart: { col: 1, row: 1 },
  spawnNodes: [
    { col: 3, row: 1 },
    { col: 7, row: 1 },
    { col: 13, row: 1 },
    { col: 7, row: 3 },
    { col: 1, row: 5 },
    { col: 7, row: 5 },
    { col: 5, row: 7 },
    { col: 11, row: 7 },
    { col: 1, row: 9 },
    { col: 1, row: 13 },
    { col: 7, row: 13 },
    { col: 13, row: 13 },
  ],
});

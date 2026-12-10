import { Maze, parseMazeGrid } from './Maze';

// Level 6 — Autumn Forest. Symmetric wings joined through a central spine; medium complexity.
const MAZE_D_ROWS = [
  '###############',
  '#.....#.#.....#',
  '#.###.#.#.###.#',
  '#.............#',
  '#.###.#.#.###.#',
  '#...#.....#...#',
  '#.#####.#####.#',
  '#.....#.#.....#',
  '#.###.#.#.###.#',
  '#.....#.#.....#',
  '#.#####.#####.#',
  '#...#.....#...#',
  '#.#.#.###.#.#.#',
  '#...#.....#...#',
  '###############',
];

export const MAZE_D = new Maze({
  id: 'maze-d',
  tiles: parseMazeGrid(MAZE_D_ROWS),
  playerStart: { col: 1, row: 1 },
  spawnNodes: [
    { col: 3, row: 1 },
    { col: 7, row: 1 },
    { col: 13, row: 1 },
    { col: 5, row: 5 },
    { col: 9, row: 5 },
    { col: 5, row: 7 },
    { col: 11, row: 7 },
    { col: 3, row: 9 },
    { col: 11, row: 9 },
    { col: 1, row: 13 },
    { col: 7, row: 13 },
    { col: 13, row: 13 },
  ],
});

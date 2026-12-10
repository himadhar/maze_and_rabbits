import { Maze, parseMazeGrid } from './Maze';

// Levels 4–5 — Autumn Forest. Asymmetric with a few short dead ends; medium complexity.
const MAZE_C_ROWS = [
  '###############',
  '#...#.....#...#',
  '#.#.###.#.#.#.#',
  '#.....#.#.#...#',
  '#####.#.#.#.###',
  '#.....#...#...#',
  '#.#.###.#.###.#',
  '#.#...#.#...#.#',
  '#.#.#.#.###.#.#',
  '#...#...#.#...#',
  '#.###.#.#.#.###',
  '#...#.........#',
  '#.#.###.#.###.#',
  '#.#.....#.....#',
  '###############',
];

export const MAZE_C = new Maze({
  id: 'maze-c',
  tiles: parseMazeGrid(MAZE_C_ROWS),
  playerStart: { col: 1, row: 1 },
  spawnNodes: [
    { col: 3, row: 1 },
    { col: 13, row: 1 },
    { col: 7, row: 3 },
    { col: 7, row: 5 },
    { col: 1, row: 7 },
    { col: 7, row: 7 },
    { col: 11, row: 7 },
    { col: 7, row: 9 },
    { col: 7, row: 11 },
    { col: 13, row: 11 },
    { col: 1, row: 13 },
    { col: 7, row: 13 },
  ],
});

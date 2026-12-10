import { Maze, parseMazeGrid } from './Maze';

// Levels 7–8 — Winter Garden. Asymmetric with more junctions and fewer straight runs; medium-high.
const MAZE_E_ROWS = [
  '###############',
  '#.....#.....#.#',
  '#.###.###.###.#',
  '#...#...#.....#',
  '#.#.#.#.#####.#',
  '#.#.....#.....#',
  '#.#.#.###.###.#',
  '#.....#...#...#',
  '#####.#.###.#.#',
  '#.....#...#...#',
  '#.#.#.###.###.#',
  '#...#.....#...#',
  '#.#.#.#.#.#.#.#',
  '#.#.....#.....#',
  '###############',
];

export const MAZE_E = new Maze({
  id: 'maze-e',
  tiles: parseMazeGrid(MAZE_E_ROWS),
  playerStart: { col: 1, row: 1 },
  spawnNodes: [
    { col: 3, row: 1 },
    { col: 7, row: 1 },
    { col: 13, row: 1 },
    { col: 7, row: 3 },
    { col: 7, row: 5 },
    { col: 1, row: 7 },
    { col: 7, row: 7 },
    { col: 13, row: 7 },
    { col: 7, row: 9 },
    { col: 1, row: 13 },
    { col: 7, row: 13 },
    { col: 13, row: 13 },
  ],
});

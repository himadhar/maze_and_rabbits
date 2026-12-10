import { Maze, parseMazeGrid } from './Maze';

// Levels 9–10 — Winter / Celebration. Symmetric bands with three crossings each; the most elaborate.
const MAZE_F_ROWS = [
  '###############',
  '#...#.....#...#',
  '#.#.###.###.#.#',
  '#...#.....#...#',
  '###.#.###.#.###',
  '#.............#',
  '#.#####.#####.#',
  '#.....#.#.....#',
  '###.#.###.#.###',
  '#.....#.#.....#',
  '#.#####.#####.#',
  '#.#.........#.#',
  '#.#.#.#.#.#.#.#',
  '#...#.....#...#',
  '###############',
];

export const MAZE_F = new Maze({
  id: 'maze-f',
  tiles: parseMazeGrid(MAZE_F_ROWS),
  playerStart: { col: 1, row: 1 },
  spawnNodes: [
    { col: 3, row: 1 },
    { col: 5, row: 1 },
    { col: 9, row: 1 },
    { col: 13, row: 1 },
    { col: 5, row: 3 },
    { col: 1, row: 7 },
    { col: 7, row: 7 },
    { col: 13, row: 7 },
    { col: 7, row: 9 },
    { col: 1, row: 13 },
    { col: 7, row: 13 },
    { col: 13, row: 13 },
  ],
});

import { Maze, parseMazeGrid } from './Maze';

const MAZE_A_ROWS = [
  '###############',
  '#.............#',
  '#.###.#####.#.#',
  '#.#.......#.#.#',
  '#.#.#####.#.#.#',
  '#.#.#...#.#.#.#',
  '#.#.#.#.#.#.#.#',
  '#.....#.#.....#',
  '#####.#.#.#####',
  '#.....#.#.....#',
  '#.###.#.#.###.#',
  '#.#.........#.#',
  '#.#.#######.#.#',
  '#.............#',
  '###############',
];

export const MAZE_A = new Maze({
  id: 'maze-a',
  tiles: parseMazeGrid(MAZE_A_ROWS),
  playerStart: { col: 1, row: 1 },
  spawnNodes: [
    { col: 7, row: 1 },
    { col: 13, row: 1 },
    { col: 3, row: 5 },
    { col: 11, row: 5 },
    { col: 1, row: 7 },
    { col: 13, row: 7 },
    { col: 5, row: 11 },
    { col: 9, row: 11 },
    { col: 1, row: 13 },
    { col: 7, row: 13 },
    { col: 13, row: 13 },
  ],
});

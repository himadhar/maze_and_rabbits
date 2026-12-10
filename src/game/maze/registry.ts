import type { Maze } from './Maze';
import { MAZE_A } from './mazeA';
import { MAZE_B } from './mazeB';
import { MAZE_C } from './mazeC';
import { MAZE_D } from './mazeD';
import { MAZE_E } from './mazeE';
import { MAZE_F } from './mazeF';

export const MAZES: readonly Maze[] = [MAZE_A, MAZE_B, MAZE_C, MAZE_D, MAZE_E, MAZE_F];

const BY_ID = new Map(MAZES.map((maze) => [maze.id, maze]));

export function getMaze(id: string): Maze {
  const maze = BY_ID.get(id);
  if (!maze) {
    throw new Error(`Unknown maze: ${id}`);
  }
  return maze;
}

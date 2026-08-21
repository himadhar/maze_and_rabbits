import type { Direction } from '../input/types';
import type { Maze } from './Maze';
import type { Vec2 } from './types';

export function corridorDashDestination(
  maze: Maze,
  position: Vec2,
  direction: Direction,
): Vec2 | null {
  if (direction.x === 0 && direction.y === 0) return null;

  let { col, row } = maze.worldToTile(position.x, position.y);
  const startCol = col;
  const startRow = row;

  while (maze.isPath(col + direction.x, row + direction.y)) {
    col += direction.x;
    row += direction.y;
  }

  if (col === startCol && row === startRow) return null;
  return maze.tileToWorldCenter(col, row);
}

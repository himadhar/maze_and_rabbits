import type { Maze } from '../maze/Maze';

export type HedgeShape = 'isolated' | 'end' | 'straight' | 'corner' | 'tee' | 'cross';

const N = 1;
const E = 2;
const S = 4;
const W = 8;

export function hedgeMask(maze: Maze, col: number, row: number): number {
  let mask = 0;
  if (maze.isWall(col, row - 1)) mask |= N;
  if (maze.isWall(col + 1, row)) mask |= E;
  if (maze.isWall(col, row + 1)) mask |= S;
  if (maze.isWall(col - 1, row)) mask |= W;
  return mask;
}

export function hedgeShape(mask: number): HedgeShape {
  const bits = bitCount(mask);
  if (bits === 0) return 'isolated';
  if (bits === 1) return 'end';
  if (bits === 3) return 'tee';
  if (bits === 4) return 'cross';
  if (mask === (N | S) || mask === (E | W)) return 'straight';
  return 'corner';
}

export function hedgeRotation(mask: number): number {
  const shape = hedgeShape(mask);
  if (shape === 'straight') return mask === (E | W) ? 90 : 0;
  if (shape === 'end') {
    if (mask === E) return 90;
    if (mask === S) return 180;
    if (mask === W) return 270;
    return 0;
  }
  if (shape === 'corner') {
    if (mask === (E | S)) return 90;
    if (mask === (S | W)) return 180;
    if (mask === (W | N)) return 270;
    return 0;
  }
  if (shape === 'tee') {
    if (mask === (E | S | W)) return 90;
    if (mask === (N | S | W)) return 180;
    if (mask === (N | E | W)) return 270;
    return 0;
  }
  return 0;
}

function bitCount(mask: number): number {
  return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1) + ((mask >> 3) & 1);
}

import { TILE_SIZE } from '../config/constants';
import type { Vec2 } from './types';
import type { Maze } from './Maze';

const EPS = 0.001;

export function moveWithCollision(
  position: Vec2,
  radius: number,
  velocity: Vec2,
  dtSeconds: number,
  maze: Maze,
): Vec2 {
  const dx = velocity.x * dtSeconds;
  const dy = velocity.y * dtSeconds;
  const distance = Math.hypot(dx, dy);
  const maxStep = Math.max(radius * 0.5, TILE_SIZE / 4);
  const steps = Math.max(1, Math.ceil(distance / maxStep));
  let x = position.x;
  let y = position.y;

  for (let i = 0; i < steps; i += 1) {
    const stepX = dx / steps;
    const stepY = dy / steps;
    const nextX = x + stepX;
    x = overlapsWall(nextX, y, radius, maze) ? snapX(nextX, y, radius, maze, stepX) : nextX;
    const nextY = y + stepY;
    y = overlapsWall(x, nextY, radius, maze) ? snapY(x, nextY, radius, maze, stepY) : nextY;
  }

  return { x, y };
}

function snapX(x: number, y: number, radius: number, maze: Maze, stepX: number): number {
  let resolved = x;
  for (const { col, row } of tilesNear(x, y, radius)) {
    if (!maze.isWall(col, row)) continue;
    const wallLeft = col * TILE_SIZE;
    const wallRight = wallLeft + TILE_SIZE;
    if (stepX >= 0) {
      resolved = Math.min(resolved, wallLeft - radius);
    } else {
      resolved = Math.max(resolved, wallRight + radius);
    }
  }
  return resolved;
}

function snapY(x: number, y: number, radius: number, maze: Maze, stepY: number): number {
  let resolved = y;
  for (const { col, row } of tilesNear(x, y, radius)) {
    if (!maze.isWall(col, row)) continue;
    const wallTop = row * TILE_SIZE;
    const wallBottom = wallTop + TILE_SIZE;
    if (stepY >= 0) {
      resolved = Math.min(resolved, wallTop - radius);
    } else {
      resolved = Math.max(resolved, wallBottom + radius);
    }
  }
  return resolved;
}

export function overlapsWall(x: number, y: number, radius: number, maze: Maze): boolean {
  return tilesNear(x, y, radius).some(({ col, row }) => maze.isWall(col, row));
}

function tilesNear(x: number, y: number, radius: number): { col: number; row: number }[] {
  const minCol = Math.floor((x - radius) / TILE_SIZE);
  const maxCol = Math.floor((x + radius - EPS) / TILE_SIZE);
  const minRow = Math.floor((y - radius) / TILE_SIZE);
  const maxRow = Math.floor((y + radius - EPS) / TILE_SIZE);
  const tiles: { col: number; row: number }[] = [];

  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      tiles.push({ col, row });
    }
  }

  return tiles;
}

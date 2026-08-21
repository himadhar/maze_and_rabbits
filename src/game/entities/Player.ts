import { DASH_SPEED_MULTIPLIER } from '../config/constants';
import type { InputManager } from '../input/InputManager';
import type { Direction } from '../input/types';
import { moveWithCollision } from '../maze/collision';
import type { Maze } from '../maze/Maze';
import type { Vec2 } from '../maze/types';

export class Player {
  x: number;
  y: number;
  radius: number;
  speed: number;
  private dashTarget: { x: number; y: number; dir: Direction } | null = null;

  constructor(x: number, y: number, radius: number, speed: number) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.speed = speed;
  }

  get isDashing(): boolean {
    return this.dashTarget !== null;
  }

  beginDash(target: Vec2, direction: Direction): void {
    if (target.x === this.x && target.y === this.y) return;
    this.dashTarget = { x: target.x, y: target.y, dir: direction };
  }

  cancelDash(): void {
    this.dashTarget = null;
  }

  update(dtSeconds: number, input: InputManager, maze: Maze): void {
    if (this.dashTarget) {
      const held = input.getDirection();
      if (
        (held.x !== 0 || held.y !== 0) &&
        (held.x !== this.dashTarget.dir.x || held.y !== this.dashTarget.dir.y)
      ) {
        this.cancelDash();
      } else {
        this.advanceDash(dtSeconds, maze);
        return;
      }
    }

    const direction = input.getDirection();
    const velocity = {
      x: direction.x * this.speed,
      y: direction.y * this.speed,
    };
    const next = moveWithCollision(
      { x: this.x, y: this.y },
      this.radius,
      velocity,
      dtSeconds,
      maze,
    );
    this.x = next.x;
    this.y = next.y;
  }

  private advanceDash(dtSeconds: number, maze: Maze): void {
    const target = this.dashTarget;
    if (!target) return;

    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distance = Math.hypot(dx, dy);
    const speed = this.speed * DASH_SPEED_MULTIPLIER;
    const step = speed * dtSeconds;
    if (distance <= step) {
      this.x = target.x;
      this.y = target.y;
      this.cancelDash();
      return;
    }

    const next = moveWithCollision(
      { x: this.x, y: this.y },
      this.radius,
      { x: (dx / distance) * speed, y: (dy / distance) * speed },
      dtSeconds,
      maze,
    );
    this.x = next.x;
    this.y = next.y;
  }
}

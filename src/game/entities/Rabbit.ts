import { VISIBILITY_WARNING_MS } from '../config/constants';

export type RabbitKind = 'normal' | 'dirty' | 'cleaned' | 'danger';

export class Rabbit {
  remainingVisibleMs: number;

  constructor(
    readonly id: number,
    public kind: RabbitKind,
    readonly col: number,
    readonly row: number,
    readonly x: number,
    readonly y: number,
    readonly visibleDurationMs: number,
  ) {
    this.remainingVisibleMs = visibleDurationMs;
  }

  get collectable(): boolean {
    return this.kind === 'normal' || this.kind === 'cleaned';
  }

  get urgent(): boolean {
    return this.remainingVisibleMs <= VISIBILITY_WARNING_MS;
  }
}

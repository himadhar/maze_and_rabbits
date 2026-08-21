import { FAST_RESCUE_RATIO, SCORE } from '../config/constants';
import type { RabbitKind } from '../entities/Rabbit';

export type RescueKind = 'normal' | 'cleaned';

export function isFastRescue(remainingVisibleMs: number, visibleDurationMs: number): boolean {
  if (visibleDurationMs <= 0) return false;
  return remainingVisibleMs >= visibleDurationMs * FAST_RESCUE_RATIO;
}

export function rescuePoints(
  kind: RescueKind,
  remainingVisibleMs: number,
  visibleDurationMs: number,
): number {
  const base = kind === 'cleaned' ? SCORE.dirty : SCORE.normal;
  return base + (isFastRescue(remainingVisibleMs, visibleDurationMs) ? SCORE.fastRescue : 0);
}

export function completionPoints(perfect: boolean): number {
  return SCORE.levelComplete + (perfect ? SCORE.perfect : 0);
}

export class ScoreRun {
  score = 0;
  safeMisses = 0;
  elapsedMs = 0;
  private finished = false;

  tick(dtMs: number): void {
    if (this.finished) return;
    this.elapsedMs += Math.max(0, dtMs);
  }

  rescue(kind: RescueKind, remainingVisibleMs: number, visibleDurationMs: number): number {
    const added = rescuePoints(kind, remainingVisibleMs, visibleDurationMs);
    this.score += added;
    return added;
  }

  miss(kind: RabbitKind): void {
    if (kind !== 'danger') this.safeMisses += 1;
  }

  get perfect(): boolean {
    return this.safeMisses === 0;
  }

  complete(): number {
    if (this.finished) return 0;
    this.finished = true;
    const added = completionPoints(this.perfect);
    this.score += added;
    return added;
  }

  reset(): void {
    this.score = 0;
    this.safeMisses = 0;
    this.elapsedMs = 0;
    this.finished = false;
  }
}

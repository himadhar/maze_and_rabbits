import type { RabbitKind } from '../entities/Rabbit';

export type PlayerPose = 'idle' | 'walk' | 'clean' | 'celebrate' | 'gameover';

export const RABBIT_HIDE_MS = 450;

export type PresentationCue =
  | { type: 'spawn'; kind: RabbitKind; x: number; y: number }
  | { type: 'hide'; id: number; x: number; y: number }
  | { type: 'clean'; x: number; y: number }
  | { type: 'collect'; id: number; x: number; y: number }
  | { type: 'danger'; x: number; y: number }
  | { type: 'warning' }
  | { type: 'complete'; finale: boolean };

export interface PresentationRabbit {
  id: number;
  kind: RabbitKind;
  x: number;
  y: number;
  urgent: boolean;
}

export interface PresentationSnapshot {
  rabbits: PresentationRabbit[];
  collected: number;
  isGameOver: boolean;
  isComplete: boolean;
  isFinale: boolean;
}

export const FOOTSTEP_INTERVAL_MS = 280;

export function emptySnapshot(): PresentationSnapshot {
  return {
    rabbits: [],
    collected: 0,
    isGameOver: false,
    isComplete: false,
    isFinale: false,
  };
}

export function rabbitHideTransform(elapsedMs: number): {
  scaleX: number;
  scaleY: number;
  sunk: number;
  done: boolean;
} {
  const progress = Math.min(1, Math.max(0, elapsedMs / RABBIT_HIDE_MS));
  const duck = progress * progress;
  return {
    scaleX: 1 + duck * 0.18,
    scaleY: 1 - duck * 0.92,
    sunk: duck * 14,
    done: elapsedMs >= RABBIT_HIDE_MS,
  };
}

export function playerCelebrateScale(finale: boolean): number {
  return finale ? 1.45 : 1;
}

export type FxBudget = 'full' | 'reduced';

/** Phone mazes (e.g. 412 CSS px → ~388 maze) stay under this; tablets/desktop do not. */
export const FX_FULL_MAZE_MIN = 480;

export function fxBudget(mazeSize: number, reducedMotion: boolean): FxBudget {
  if (reducedMotion || mazeSize < FX_FULL_MAZE_MIN) return 'reduced';
  return 'full';
}

export function completeFx(
  finale: boolean,
  partyWorld: boolean,
  budget: FxBudget = 'full',
): { confetti: number; sparkle: number; flowers: number; extraRabbits: number } {
  const burst = finale
    ? {
        confetti: partyWorld ? 96 : 72,
        sparkle: 40,
        flowers: 18,
        extraRabbits: 4,
      }
    : {
        confetti: partyWorld ? 48 : 22,
        sparkle: partyWorld ? 24 : 0,
        flowers: 0,
        extraRabbits: 0,
      };
  if (budget === 'full') return burst;
  return {
    confetti: scaleFx(burst.confetti),
    sparkle: scaleFx(burst.sparkle),
    flowers: scaleFx(burst.flowers),
    extraRabbits: burst.extraRabbits,
  };
}

function scaleFx(count: number): number {
  if (count <= 0) return 0;
  return Math.max(1, Math.ceil(count * 0.35));
}

export function diffPresentationCues(
  prev: PresentationSnapshot,
  next: PresentationSnapshot,
): PresentationCue[] {
  if (!prev.isGameOver && next.isGameOver) {
    const rabbit =
      next.rabbits.find((item) => item.kind === 'danger') ??
      prev.rabbits.find((item) => item.kind === 'danger') ??
      next.rabbits[0] ??
      prev.rabbits[0];
    return [{ type: 'danger', x: rabbit?.x ?? 0, y: rabbit?.y ?? 0 }];
  }

  const cues: PresentationCue[] = [];
  if (!prev.isComplete && next.isComplete) {
    cues.push({ type: 'complete', finale: next.isFinale });
  }

  const prevById = new Map(prev.rabbits.map((rabbit) => [rabbit.id, rabbit]));
  const nextById = new Map(next.rabbits.map((rabbit) => [rabbit.id, rabbit]));

  for (const rabbit of next.rabbits) {
    const before = prevById.get(rabbit.id);
    if (!before) {
      cues.push({ type: 'spawn', kind: rabbit.kind, x: rabbit.x, y: rabbit.y });
      continue;
    }
    if (before.kind === 'dirty' && rabbit.kind === 'cleaned') {
      cues.push({ type: 'clean', x: rabbit.x, y: rabbit.y });
    }
    if (!before.urgent && rabbit.urgent) {
      cues.push({ type: 'warning' });
    }
  }

  let collectedDelta = next.collected - prev.collected;
  for (const rabbit of prev.rabbits) {
    if (nextById.has(rabbit.id)) continue;
    if ((rabbit.kind === 'normal' || rabbit.kind === 'cleaned') && collectedDelta > 0) {
      cues.push({ type: 'collect', id: rabbit.id, x: rabbit.x, y: rabbit.y });
      collectedDelta -= 1;
    } else {
      cues.push({ type: 'hide', id: rabbit.id, x: rabbit.x, y: rabbit.y });
    }
  }

  return cues;
}

export function playerPose(state: {
  moving: boolean;
  cleaning: boolean;
  gameOver: boolean;
  complete: boolean;
}): PlayerPose {
  if (state.gameOver) return 'gameover';
  if (state.complete) return 'celebrate';
  if (state.cleaning) return 'clean';
  if (state.moving) return 'walk';
  return 'idle';
}

export function shouldPlayFootstep(
  sinceLastMs: number,
  walking: boolean,
  frozen: boolean,
): boolean {
  if (!walking || frozen) return false;
  return sinceLastMs === 0 || sinceLastMs >= FOOTSTEP_INTERVAL_MS;
}

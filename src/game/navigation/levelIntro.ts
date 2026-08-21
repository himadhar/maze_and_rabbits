import type { LevelConfig } from '../config/levels';

export interface LevelIntroCopy {
  title: string;
  goal: string;
  warning: string | null;
}

export function levelIntroCopy(level: LevelConfig): LevelIntroCopy {
  return {
    title: `LEVEL ${level.level}`,
    goal: `Rescue ${level.rabbitsRequired} rabbits`,
    warning: dangerWarning(level.dangerProbability),
  };
}

function dangerWarning(dangerProbability: number): string | null {
  if (dangerProbability <= 0) return null;
  if (dangerProbability >= 0.15) {
    return 'Watch out! Danger rabbits are appearing more often.';
  }
  return 'Watch out! Some rabbits have two black ears.';
}

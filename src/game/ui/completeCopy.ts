import { LEVELS } from '../config/levels';

export interface CompleteOverlayInput {
  level: number;
  collected: number;
  required: number;
  score: number;
  isFinal: boolean;
  bestTimeMs?: number;
}

export interface CompleteOverlayModel {
  title: string;
  copy: string;
  primaryLabel: string;
  showLevels: boolean;
  rescued: string;
  rescuedLabel: string;
  scoreLabel: string;
  score: string;
  bestTime: string;
}

export function campaignRabbitsRequired(): number {
  return LEVELS.reduce((sum, level) => sum + level.rabbitsRequired, 0);
}

export function formatBestTime(ms: number | undefined): string {
  if (ms === undefined) return '—';
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function completeOverlayModel(info: CompleteOverlayInput): CompleteOverlayModel {
  if (info.isFinal) {
    return {
      title: 'YOU DID IT!',
      copy: 'All the rabbits are safe!',
      primaryLabel: 'PLAY AGAIN',
      showLevels: true,
      rescued: String(campaignRabbitsRequired()),
      rescuedLabel: 'Rabbits rescued:',
      scoreLabel: 'Final Score:',
      score: info.score.toLocaleString('en-US'),
      bestTime: formatBestTime(info.bestTimeMs),
    };
  }
  return {
    title: `LEVEL ${info.level} COMPLETE`,
    copy: 'The next meadow is open.',
    primaryLabel: 'NEXT LEVEL',
    showLevels: false,
    rescued: `${info.collected} / ${info.required}`,
    rescuedLabel: 'Rabbits rescued:',
    scoreLabel: 'Score:',
    score: info.score.toLocaleString('en-US'),
    bestTime: formatBestTime(info.bestTimeMs),
  };
}

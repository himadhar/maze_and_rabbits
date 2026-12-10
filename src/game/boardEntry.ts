import cardArt from '@/assets/banner.png';
import type { GameDescriptor } from '../board/games';
import { LEVELS } from './config/levels';
import { ProgressionStore } from './progress/ProgressionStore';

/** Maze and Rabbits as seen by the game board: ranked by best run score. */
export const MAZE_AND_RABBITS: GameDescriptor = {
  id: 'maze-and-rabbits',
  title: 'Maze and Rabbits',
  tagline: 'Find, clean and collect rabbits in the hedge maze.',
  art: cardArt,
  statLabels: ['Levels'],
  standing(storage) {
    const progress = new ProgressionStore(storage);
    if (progress.levelsCleared === 0 && progress.highScore === 0) return null;
    return {
      score: progress.highScore,
      stats: [
        {
          label: 'Levels',
          value: `${progress.levelsCleared}/${LEVELS.length}`,
        },
      ],
    };
  },
  cardStats(storage) {
    const progress = new ProgressionStore(storage);
    return [
      {
        label: 'Levels cleared',
        value: `${progress.levelsCleared}/${LEVELS.length}`,
      },
      { label: 'Points earned', value: progress.totalPoints.toLocaleString() },
      { label: 'Best run', value: progress.highScore.toLocaleString() },
    ];
  },
};

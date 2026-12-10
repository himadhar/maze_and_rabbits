import type { GameDescriptor } from '../board/games';
import cardArt from './assets/card.svg';
import { bestScore, loadStats } from './stats';

/** Garden Snake as seen by the game board: ranked by best score in either mode. */
export const GARDEN_SNAKE: GameDescriptor = {
  id: 'garden-snake',
  title: 'Garden Snake',
  tagline: 'The classic: munch apples, grow long, never bite your tail.',
  art: cardArt,
  statLabels: ['Games'],
  standing(storage) {
    const stats = loadStats(storage);
    if (stats.gamesPlayed === 0) return null;
    return {
      score: bestScore(stats),
      stats: [{ label: 'Games', value: stats.gamesPlayed.toLocaleString() }],
    };
  },
  cardStats(storage) {
    const stats = loadStats(storage);
    return [
      { label: 'Best score', value: bestScore(stats).toLocaleString() },
      { label: 'Games played', value: stats.gamesPlayed.toLocaleString() },
      { label: 'Apples eaten', value: stats.applesEaten.toLocaleString() },
    ];
  },
};

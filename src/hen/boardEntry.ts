import type { GameDescriptor } from '../board/games';
import cardArt from './assets/card.svg';
import { loadStats } from './stats';

/** Hen Catch as seen by the game board: ranked by best round score. */
export const HEN_CATCH: GameDescriptor = {
  id: 'hen-catch',
  title: 'Hen Catch',
  tagline: 'Catch the eggs, skip the rotten ones. One easy minute in the hen yard.',
  art: cardArt,
  statLabels: ['Rounds'],
  standing(storage) {
    const stats = loadStats(storage);
    if (stats.roundsPlayed === 0) return null;
    return {
      score: stats.best,
      stats: [{ label: 'Rounds', value: stats.roundsPlayed.toLocaleString() }],
    };
  },
  cardStats(storage) {
    const stats = loadStats(storage);
    return [
      { label: 'Best score', value: stats.best.toLocaleString() },
      { label: 'Rounds played', value: stats.roundsPlayed.toLocaleString() },
      { label: 'Eggs caught', value: stats.eggsCaught.toLocaleString() },
    ];
  },
};

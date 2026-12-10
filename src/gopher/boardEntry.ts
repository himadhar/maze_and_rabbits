import type { GameDescriptor } from '../board/games';
import cardArt from './assets/card.svg';
import { loadStats } from './stats';

/** Gopher Whack as seen by the game board: ranked by best round score. */
export const GOPHER_WHACK: GameDescriptor = {
  id: 'gopher-whack',
  title: 'Gopher Whack',
  tagline: 'Bonk the gophers, spare the rabbits. One easy minute in the garden.',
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
      { label: 'Gophers bonked', value: stats.gophersBonked.toLocaleString() },
    ];
  },
};

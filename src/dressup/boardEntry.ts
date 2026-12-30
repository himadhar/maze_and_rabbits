import type { GameDescriptor } from '../board/games';
import cardArt from './assets/card.svg';
import { loadSave } from './store';

/** Dress Up as seen by the game board: nothing to win, so it is never ranked. */
export const DRESS_UP: GameDescriptor = {
  id: 'dress-up',
  title: 'Dress Up',
  tagline: 'Pick a person, pick a wardrobe, and dress them up your way.',
  art: cardArt,
  invite: 'Nobody is dressed up yet. Come and pick some clothes!',
  statLabels: [],
  standing: () => null,
  // Ids never go down, so this stays true after every look is taken out of the lookbook.
  played: (storage) => loadSave(storage).nextId > 1,
  cardStats: (storage) => [
    { label: 'Looks saved', value: loadSave(storage).looks.length.toLocaleString() },
  ],
};

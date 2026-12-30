import { DRESS_UP } from '../dressup/boardEntry';
import { MAZE_AND_RABBITS } from '../game/boardEntry';
import { GOPHER_WHACK } from '../gopher/boardEntry';
import { HEN_CATCH } from '../hen/boardEntry';
import { GARDEN_SNAKE } from '../snake/boardEntry';
import type { GameDescriptor } from './games';

/** Every game on the board. New games register here with their own descriptor. */
export const GAMES: readonly GameDescriptor[] = [
  MAZE_AND_RABBITS,
  GARDEN_SNAKE,
  GOPHER_WHACK,
  HEN_CATCH,
  DRESS_UP,
];

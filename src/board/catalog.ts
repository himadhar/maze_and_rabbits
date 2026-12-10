import { MAZE_AND_RABBITS } from '../game/boardEntry';
import type { GameDescriptor } from './games';

/** Every game on the board. New games register here with their own descriptor. */
export const GAMES: readonly GameDescriptor[] = [MAZE_AND_RABBITS];

import type { KeyValueStore } from './storage';

/** One stat column a game shows on its leaderboard (e.g. "Furthest level"). */
export interface LeaderboardStat {
  label: string;
  value: string;
}

/** A profile's standing in one game. `score` is what the leaderboard ranks by (higher is better). */
export interface GameStanding {
  score: number;
  stats: LeaderboardStat[];
}

/** How a game plugs into the board. Add one entry per game to `GAMES`. */
export interface GameDescriptor {
  id: string;
  title: string;
  /** One line under the title on the Games home card. */
  tagline: string;
  /** Card art URL (wide image, roughly 3:2). Optional. */
  art?: string;
  /** Labels for `GameStanding.stats`, in display order. */
  statLabels: string[];
  /**
   * Read a profile's save for this game; null when the profile has not scored yet.
   * Unranked games always return null and implement `played` instead.
   */
  standing(storage: KeyValueStore): GameStanding | null;
  /** For games without a ranking: whether this profile has played. */
  played?(storage: KeyValueStore): boolean;
  /** Replaces the default text on the card of a game the profile has not played. */
  invite?: string;
  /** Stats shown on this game's Games home card for one profile (zeroes when unplayed). */
  cardStats(storage: KeyValueStore): LeaderboardStat[];
}

/** Whether a profile has played a game: the game's own answer, or else having a standing. */
export function hasPlayed(game: GameDescriptor, storage: KeyValueStore): boolean {
  return game.played ? game.played(storage) : game.standing(storage) !== null;
}

/**
 * A game with its own screens. The board opens it from its card; it calls the exit
 * handler when the player wants to go back to the Games home.
 */
export interface BoardGameApp {
  open(): void;
  close(): void;
  onExit(handler: () => void): void;
}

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
  /** Labels for `GameStanding.stats`, in display order. */
  statLabels: string[];
  /** Read a profile's save for this game; null when the profile has not scored yet. */
  standing(storage: KeyValueStore): GameStanding | null;
}

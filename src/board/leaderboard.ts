import type { GameDescriptor, LeaderboardStat } from './games';
import type { ProfileStore } from './profiles';

export interface LeaderboardRow {
  rank: number;
  profileId: string;
  name: string;
  score: number;
  stats: LeaderboardStat[];
  isActive: boolean;
}

/** Every profile that has scored in `game`, best first. Equal scores share a rank (1, 1, 3). */
export function buildLeaderboard(profiles: ProfileStore, game: GameDescriptor): LeaderboardRow[] {
  const activeId = profiles.active.id;
  const scored = profiles.profiles
    .map((profile) => ({
      profile,
      standing: game.standing(profiles.gameStorage(game.id, profile.id)),
    }))
    .filter((entry) => entry.standing !== null)
    .sort(
      (a, b) =>
        b.standing!.score - a.standing!.score || a.profile.createdAt - b.profile.createdAt,
    );

  return scored.map(({ profile, standing }) => ({
    rank: scored.findIndex((entry) => entry.standing!.score === standing!.score) + 1,
    profileId: profile.id,
    name: profile.name,
    score: standing!.score,
    stats: standing!.stats,
    isActive: profile.id === activeId,
  }));
}

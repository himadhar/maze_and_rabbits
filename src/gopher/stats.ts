import type { KeyValueStore } from '../board/storage';

export const WHACK_STATS_KEY = 'gopher-whack-stats';

/** Per-player Gopher Whack save. */
export interface WhackStats {
  best: number;
  roundsPlayed: number;
  gophersBonked: number;
}

export function emptyStats(): WhackStats {
  return { best: 0, roundsPlayed: 0, gophersBonked: 0 };
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

export function loadStats(storage: KeyValueStore): WhackStats {
  try {
    const raw = JSON.parse(
      storage.getItem(WHACK_STATS_KEY) ?? 'null',
    ) as Partial<WhackStats> | null;
    if (!raw || typeof raw !== 'object') return emptyStats();
    return {
      best: count(raw.best),
      roundsPlayed: count(raw.roundsPlayed),
      gophersBonked: count(raw.gophersBonked),
    };
  } catch {
    return emptyStats();
  }
}

/** Record a finished round. Returns the updated stats and whether it beat the saved best. */
export function recordRound(
  storage: KeyValueStore,
  round: { score: number; bonked: number },
): { stats: WhackStats; newBest: boolean } {
  const stats = loadStats(storage);
  const newBest = round.score > stats.best;
  if (newBest) stats.best = round.score;
  stats.roundsPlayed += 1;
  stats.gophersBonked += round.bonked;
  storage.setItem(WHACK_STATS_KEY, JSON.stringify(stats));
  return { stats, newBest };
}

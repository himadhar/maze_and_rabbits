import type { KeyValueStore } from '../board/storage';

export const HEN_STATS_KEY = 'hen-catch-stats';

/** Per-player Hen Catch save. */
export interface HenStats {
  best: number;
  roundsPlayed: number;
  eggsCaught: number;
}

export function emptyStats(): HenStats {
  return { best: 0, roundsPlayed: 0, eggsCaught: 0 };
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

export function loadStats(storage: KeyValueStore): HenStats {
  try {
    const raw = JSON.parse(storage.getItem(HEN_STATS_KEY) ?? 'null') as Partial<HenStats> | null;
    if (!raw || typeof raw !== 'object') return emptyStats();
    return {
      best: count(raw.best),
      roundsPlayed: count(raw.roundsPlayed),
      eggsCaught: count(raw.eggsCaught),
    };
  } catch {
    return emptyStats();
  }
}

/** Record a finished round. Returns the updated stats and whether it beat the saved best. */
export function recordRound(
  storage: KeyValueStore,
  round: { score: number; caught: number },
): { stats: HenStats; newBest: boolean } {
  const stats = loadStats(storage);
  const newBest = round.score > stats.best;
  if (newBest) stats.best = round.score;
  stats.roundsPlayed += 1;
  stats.eggsCaught += round.caught;
  storage.setItem(HEN_STATS_KEY, JSON.stringify(stats));
  return { stats, newBest };
}

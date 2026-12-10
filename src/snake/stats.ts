import type { KeyValueStore } from '../board/storage';
import type { Mode } from './logic';

export const SNAKE_STATS_KEY = 'snake-stats';
export const SNAKE_SETTINGS_KEY = 'snake-settings';

/** Per-player Snake save. */
export interface SnakeStats {
  best: Record<Mode, number>;
  gamesPlayed: number;
  applesEaten: number;
  longest: number;
}

export interface SnakeSettings {
  mode: Mode;
}

export function emptyStats(): SnakeStats {
  return { best: { walls: 0, wrap: 0 }, gamesPlayed: 0, applesEaten: 0, longest: 0 };
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

export function loadStats(storage: KeyValueStore): SnakeStats {
  try {
    const raw = JSON.parse(
      storage.getItem(SNAKE_STATS_KEY) ?? 'null',
    ) as Partial<SnakeStats> | null;
    if (!raw || typeof raw !== 'object') return emptyStats();
    const best = (raw.best ?? {}) as Partial<Record<Mode, unknown>>;
    return {
      best: { walls: count(best.walls), wrap: count(best.wrap) },
      gamesPlayed: count(raw.gamesPlayed),
      applesEaten: count(raw.applesEaten),
      longest: count(raw.longest),
    };
  } catch {
    return emptyStats();
  }
}

export function bestScore(stats: SnakeStats): number {
  return Math.max(stats.best.walls, stats.best.wrap);
}

/** Record a finished run. Returns the updated stats and whether it beat the mode's best. */
export function recordRun(
  storage: KeyValueStore,
  run: { mode: Mode; score: number; eaten: number; length: number },
): { stats: SnakeStats; newBest: boolean } {
  const stats = loadStats(storage);
  const newBest = run.score > stats.best[run.mode];
  if (newBest) stats.best[run.mode] = run.score;
  stats.gamesPlayed += 1;
  stats.applesEaten += run.eaten;
  stats.longest = Math.max(stats.longest, run.length);
  storage.setItem(SNAKE_STATS_KEY, JSON.stringify(stats));
  return { stats, newBest };
}

export function loadSettings(storage: KeyValueStore): SnakeSettings {
  try {
    const raw = JSON.parse(
      storage.getItem(SNAKE_SETTINGS_KEY) ?? 'null',
    ) as Partial<SnakeSettings> | null;
    return { mode: raw?.mode === 'wrap' ? 'wrap' : 'walls' };
  } catch {
    return { mode: 'walls' };
  }
}

export function saveSettings(storage: KeyValueStore, settings: SnakeSettings): void {
  storage.setItem(SNAKE_SETTINGS_KEY, JSON.stringify(settings));
}

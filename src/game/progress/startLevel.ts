import { LEVELS, getLevelConfig } from '../config/levels';

const MAX_LEVEL = LEVELS.length;

export function parseQaLevel(search: string): number | null {
  const raw = new URLSearchParams(search.startsWith('?') ? search : `?${search}`).get('level');
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed)) return null;
  try {
    getLevelConfig(parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function resolveStartLevel(highestUnlockedLevel: number, search: string): number {
  const qa = parseQaLevel(search);
  if (qa !== null) return qa;
  if (!Number.isFinite(highestUnlockedLevel)) return 1;
  return Math.min(MAX_LEVEL, Math.max(1, Math.trunc(highestUnlockedLevel)));
}

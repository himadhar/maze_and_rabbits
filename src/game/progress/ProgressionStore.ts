import { PROGRESS_STORAGE_KEY, SETTINGS_STORAGE_KEY } from '../config/constants';
import { LEVELS } from '../config/levels';
import type { KeyValueStore } from '../../board/storage';
import { DEFAULT_SETTINGS, parseSettings, type GameSettings } from './settings';

export type { KeyValueStore };

interface ProgressData {
  highestUnlockedLevel: number;
  highScore: number;
  levelScores: Record<string, number>;
  levelTimes: Record<string, number>;
  tutorialCompleted: boolean;
}

const MAX_LEVEL = LEVELS.length;

function emptyProgress(): ProgressData {
  return {
    highestUnlockedLevel: 1,
    highScore: 0,
    levelScores: {},
    levelTimes: {},
    tutorialCompleted: false,
  };
}

function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.min(MAX_LEVEL, Math.max(1, Math.trunc(level)));
}

function asScoreMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === 'number' && Number.isFinite(entry)) {
      result[key] = entry;
    }
  }
  return result;
}

function parseProgress(raw: string | null): ProgressData {
  if (!raw) return emptyProgress();
  try {
    const parsed = JSON.parse(raw) as Partial<ProgressData>;
    return {
      highestUnlockedLevel: clampLevel(Number(parsed.highestUnlockedLevel ?? 1)),
      highScore:
        typeof parsed.highScore === 'number' && Number.isFinite(parsed.highScore)
          ? Math.max(0, parsed.highScore)
          : 0,
      levelScores: asScoreMap(parsed.levelScores),
      levelTimes: asScoreMap(parsed.levelTimes),
      tutorialCompleted: parsed.tutorialCompleted === true,
    };
  } catch {
    return emptyProgress();
  }
}

/** Settings used to live inside the progress save; read them so they can be carried over. */
function legacySettings(raw: string | null): GameSettings | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { settings?: unknown };
    return parsed.settings ? parseSettings(parsed.settings) : null;
  } catch {
    return null;
  }
}

function parseStoredSettings(raw: string): GameSettings {
  try {
    return parseSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * Progress (unlocks, scores, tutorial) lives in `storage` — per player.
 * Settings live in `settingsStorage` — per device, shared by every player.
 */
export class ProgressionStore {
  private data: ProgressData;
  private settingsData: GameSettings;

  constructor(
    private storage: KeyValueStore,
    private readonly settingsStorage: KeyValueStore = storage,
  ) {
    const rawProgress = storage.getItem(PROGRESS_STORAGE_KEY);
    this.data = parseProgress(rawProgress);
    const rawSettings = settingsStorage.getItem(SETTINGS_STORAGE_KEY);
    if (rawSettings !== null) {
      this.settingsData = parseStoredSettings(rawSettings);
    } else {
      this.settingsData = legacySettings(rawProgress) ?? { ...DEFAULT_SETTINGS };
      if (rawProgress !== null) this.persistSettings();
    }
  }

  /** Point at another player's save and reload it. Device settings are unaffected. */
  useStorage(storage: KeyValueStore): void {
    this.storage = storage;
    this.data = parseProgress(storage.getItem(PROGRESS_STORAGE_KEY));
  }

  get levelsCleared(): number {
    return Object.keys(this.data.levelScores).length;
  }

  /** Sum of the best score on every cleared level. */
  get totalPoints(): number {
    return Object.values(this.data.levelScores).reduce((sum, score) => sum + score, 0);
  }

  get highestUnlockedLevel(): number {
    return this.data.highestUnlockedLevel;
  }

  get highScore(): number {
    return this.data.highScore;
  }

  get tutorialCompleted(): boolean {
    return this.data.tutorialCompleted;
  }

  get settings(): GameSettings {
    return { ...this.settingsData };
  }

  bestScore(level: number): number | undefined {
    const value = this.data.levelScores[String(level)];
    return value === undefined ? undefined : value;
  }

  bestTimeMs(level: number): number | undefined {
    const value = this.data.levelTimes[String(level)];
    return value === undefined ? undefined : value;
  }

  isLevelUnlocked(level: number): boolean {
    return clampLevel(level) <= this.data.highestUnlockedLevel && level >= 1 && level <= MAX_LEVEL;
  }

  nextPlayLevel(): number {
    return this.data.highestUnlockedLevel;
  }

  markTutorialCompleted(): void {
    this.data.tutorialCompleted = true;
    this.persist();
  }

  setSettings(patch: Partial<GameSettings>): void {
    this.settingsData = parseSettings({ ...this.settingsData, ...patch });
    this.persistSettings();
  }

  recordCompletion(level: number, levelScore: number, timeMs: number, sessionScore: number): void {
    const current = clampLevel(level);
    const nextUnlock = Math.min(MAX_LEVEL, current + 1);
    this.data.highestUnlockedLevel = Math.max(this.data.highestUnlockedLevel, nextUnlock);
    this.data.highScore = Math.max(this.data.highScore, sessionScore);

    const key = String(current);
    const previousScore = this.data.levelScores[key];
    this.data.levelScores[key] =
      previousScore === undefined ? levelScore : Math.max(previousScore, levelScore);

    const previousTime = this.data.levelTimes[key];
    this.data.levelTimes[key] =
      previousTime === undefined ? timeMs : Math.min(previousTime, timeMs);

    this.persist();
  }

  private persist(): void {
    this.storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(this.data));
  }

  private persistSettings(): void {
    this.settingsStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settingsData));
  }
}

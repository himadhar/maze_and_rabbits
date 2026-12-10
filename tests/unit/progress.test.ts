import { describe, expect, it } from 'vitest';
import { ProgressionStore, type KeyValueStore } from '@/game/progress/ProgressionStore';
import { resolveStartLevel } from '@/game/progress/startLevel';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStore {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe('ProgressionStore', () => {
  it('starts with level 1 unlocked and empty scores', () => {
    const store = new ProgressionStore(memoryStorage());
    expect(store.highestUnlockedLevel).toBe(1);
    expect(store.highScore).toBe(0);
    expect(store.bestScore(1)).toBeUndefined();
    expect(store.bestTimeMs(1)).toBeUndefined();
  });

  it('unlocks the next level sequentially and never past 10', () => {
    const store = new ProgressionStore(memoryStorage());
    store.recordCompletion(1, 900, 12_000, 900);
    expect(store.highestUnlockedLevel).toBe(2);

    store.recordCompletion(9, 800, 20_000, 8000);
    expect(store.highestUnlockedLevel).toBe(10);

    store.recordCompletion(10, 1000, 30_000, 12_000);
    expect(store.highestUnlockedLevel).toBe(10);
  });

  it('keeps the best per-level score, fastest time, and overall high score', () => {
    const store = new ProgressionStore(memoryStorage());
    store.recordCompletion(1, 700, 15_000, 700);
    store.recordCompletion(1, 900, 18_000, 900);
    store.recordCompletion(1, 800, 11_000, 1600);

    expect(store.bestScore(1)).toBe(900);
    expect(store.bestTimeMs(1)).toBe(11_000);
    expect(store.highScore).toBe(1600);
  });

  it('persists across store instances and recovers from corrupt data', () => {
    const storage = memoryStorage();
    const first = new ProgressionStore(storage);
    first.recordCompletion(2, 1100, 9000, 2000);

    const reloaded = new ProgressionStore(storage);
    expect(reloaded.highestUnlockedLevel).toBe(3);
    expect(reloaded.bestScore(2)).toBe(1100);
    expect(reloaded.bestTimeMs(2)).toBe(9000);
    expect(reloaded.highScore).toBe(2000);

    storage.setItem('maze-and-rabbits-progress', '{not json');
    const recovered = new ProgressionStore(storage);
    expect(recovered.highestUnlockedLevel).toBe(1);
    expect(recovered.highScore).toBe(0);
  });

  it('starts with the tutorial incomplete and default settings', () => {
    const store = new ProgressionStore(memoryStorage());
    expect(store.tutorialCompleted).toBe(false);
    expect(store.settings).toEqual({
      music: true,
      soundEffects: true,
      haptics: true,
      touchControls: 'auto',
    });
  });

  it('persists tutorialCompleted and settings without dropping unlocks', () => {
    const storage = memoryStorage();
    const store = new ProgressionStore(storage);
    store.recordCompletion(1, 100, 1000, 100);
    store.markTutorialCompleted();
    store.setSettings({ music: false, touchControls: 'off' });

    const reloaded = new ProgressionStore(storage);
    expect(reloaded.tutorialCompleted).toBe(true);
    expect(reloaded.settings.music).toBe(false);
    expect(reloaded.settings.soundEffects).toBe(true);
    expect(reloaded.settings.touchControls).toBe('off');
    expect(reloaded.highestUnlockedLevel).toBe(2);

    const raw = JSON.parse(storage.getItem('maze-and-rabbits-progress') ?? '{}') as Record<
      string,
      unknown
    >;
    expect(raw.tutorialCompleted).toBe(true);
    expect(raw.settings).toBeUndefined();
    expect(JSON.parse(storage.getItem('maze-and-rabbits-settings') ?? '{}')).toMatchObject({
      music: false,
      touchControls: 'off',
    });
  });

  it('keeps settings in their own storage so they survive switching saves', () => {
    const device = memoryStorage();
    const ann = memoryStorage();
    const bo = memoryStorage();
    const store = new ProgressionStore(ann, device);
    store.setSettings({ music: false });
    store.recordCompletion(1, 100, 1000, 100);

    store.useStorage(bo);
    expect(store.settings.music).toBe(false);
    expect(store.highestUnlockedLevel).toBe(1);
    expect(ann.getItem('maze-and-rabbits-settings')).toBeNull();
  });

  it('carries settings from an older save into device settings once', () => {
    const device = memoryStorage();
    const save = memoryStorage({
      'maze-and-rabbits-progress': JSON.stringify({
        highestUnlockedLevel: 2,
        settings: { music: false, touchControls: 'on' },
      }),
    });
    const store = new ProgressionStore(save, device);
    expect(store.settings).toMatchObject({ music: false, touchControls: 'on' });
    expect(JSON.parse(device.getItem('maze-and-rabbits-settings') ?? '{}')).toMatchObject({
      music: false,
    });

    // Another player's older save does not overwrite the now-established device settings.
    const other = memoryStorage({
      'maze-and-rabbits-progress': JSON.stringify({ settings: { music: true } }),
    });
    expect(new ProgressionStore(other, device).settings.music).toBe(false);
  });

  it('recovers missing tutorial and settings keys from older saves', () => {
    const storage = memoryStorage({
      'maze-and-rabbits-progress': JSON.stringify({
        highestUnlockedLevel: 4,
        highScore: 800,
        levelScores: { '1': 900 },
        levelTimes: { '1': 12_000 },
      }),
    });
    const store = new ProgressionStore(storage);
    expect(store.highestUnlockedLevel).toBe(4);
    expect(store.tutorialCompleted).toBe(false);
    expect(store.settings.touchControls).toBe('auto');
  });

  it('treats only sequentially unlocked levels as playable', () => {
    const store = new ProgressionStore(memoryStorage());
    store.recordCompletion(1, 100, 1000, 100);
    expect(store.isLevelUnlocked(1)).toBe(true);
    expect(store.isLevelUnlocked(2)).toBe(true);
    expect(store.isLevelUnlocked(3)).toBe(false);
    expect(store.nextPlayLevel()).toBe(2);
  });
});

describe('resolveStartLevel', () => {
  it('continues from the highest unlocked level when there is no QA hook', () => {
    expect(resolveStartLevel(4, '')).toBe(4);
    expect(resolveStartLevel(99, '')).toBe(10);
    expect(resolveStartLevel(0, '')).toBe(1);
  });

  it('lets ?level=N jump for QA without using it as progression', () => {
    expect(resolveStartLevel(1, '?level=7')).toBe(7);
    expect(resolveStartLevel(5, '?level=nope')).toBe(5);
    expect(resolveStartLevel(2, '?level=0')).toBe(2);
  });
});

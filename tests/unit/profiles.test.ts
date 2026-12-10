import { describe, expect, it } from 'vitest';
import { buildLeaderboard } from '@/board/leaderboard';
import {
  PROFILES_KEY,
  ProfileNameInvalid,
  ProfileStore,
  gameKeyPrefix,
} from '@/board/profiles';
import { memoryBoardStorage, type BoardStorage } from '@/board/storage';
import { MAZE_AND_RABBITS } from '@/game/boardEntry';
import { PROGRESS_STORAGE_KEY } from '@/game/config/constants';
import { ProgressionStore } from '@/game/progress/ProgressionStore';

const GAME = MAZE_AND_RABBITS.id;

function store(storage: BoardStorage = memoryBoardStorage(), now = () => 1000) {
  let n = 0;
  return new ProfileStore(storage, {
    legacy: [{ gameId: GAME, key: PROGRESS_STORAGE_KEY }],
    now,
    newId: () => `id${(n += 1)}`,
  });
}

function progressFor(profiles: ProfileStore, id?: string) {
  return new ProgressionStore(profiles.gameStorage(GAME, id));
}

describe('ProfileStore', () => {
  it('creates a default "Player 1" profile on first run and persists it', () => {
    const storage = memoryBoardStorage();
    const profiles = store(storage);
    expect(profiles.profiles.map((p) => p.name)).toEqual(['Player 1']);
    expect(profiles.active.name).toBe('Player 1');
    expect(JSON.parse(storage.getItem(PROFILES_KEY)!).activeId).toBe(profiles.active.id);

    const reloaded = store(storage);
    expect(reloaded.active.id).toBe(profiles.active.id);
  });

  it('moves a pre-profile save into the first profile', () => {
    const legacy = JSON.stringify({ highestUnlockedLevel: 4, highScore: 3200 });
    const storage = memoryBoardStorage({ [PROGRESS_STORAGE_KEY]: legacy });
    const profiles = store(storage);
    const progress = progressFor(profiles);
    expect(progress.highestUnlockedLevel).toBe(4);
    expect(progress.highScore).toBe(3200);
    expect(storage.getItem(gameKeyPrefix(profiles.active.id, GAME) + PROGRESS_STORAGE_KEY)).toBe(
      legacy,
    );
  });

  it('only migrates once, so a later legacy write does not overwrite profile data', () => {
    const storage = memoryBoardStorage();
    const profiles = store(storage);
    progressFor(profiles).recordCompletion(1, 900, 10_000, 900);
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ highScore: 1 }));
    expect(progressFor(store(storage)).highScore).toBe(900);
  });

  it('keeps each profile’s game progress separate', () => {
    const profiles = store();
    const first = profiles.active.id;
    const second = profiles.create('Sasha').id;

    progressFor(profiles, first).recordCompletion(1, 900, 10_000, 900);
    expect(progressFor(profiles, first).highestUnlockedLevel).toBe(2);
    expect(progressFor(profiles, second).highestUnlockedLevel).toBe(1);
    expect(progressFor(profiles, second).highScore).toBe(0);
  });

  it('switches the active profile and remembers it across reloads', () => {
    const storage = memoryBoardStorage();
    const profiles = store(storage);
    const sasha = profiles.create('Sasha');
    profiles.setActive(sasha.id);
    expect(store(storage).active.name).toBe('Sasha');
  });

  it('validates names: trimmed, non-empty, max 16 chars, unique ignoring case', () => {
    const profiles = store();
    expect(profiles.validateName('   ')).toBe('empty');
    expect(profiles.validateName('a'.repeat(17))).toBe('too-long');
    expect(profiles.validateName('a'.repeat(16))).toBeNull();
    expect(profiles.validateName('  player 1 ')).toBe('taken');
    expect(() => profiles.create('PLAYER 1')).toThrow(ProfileNameInvalid);
    expect(profiles.create('  Sasha   D  ').name).toBe('Sasha D');
  });

  it('renames a profile, allowing a case change of its own name', () => {
    const profiles = store();
    const id = profiles.active.id;
    profiles.rename(id, 'player 1');
    expect(profiles.active.name).toBe('player 1');
    profiles.create('Sasha');
    expect(() => profiles.rename(id, 'sasha')).toThrow(ProfileNameInvalid);
  });

  it('deletes a profile with all its saves and falls back to another active profile', () => {
    const storage = memoryBoardStorage();
    const profiles = store(storage);
    const keep = profiles.active.id;
    const gone = profiles.create('Sasha').id;
    profiles.setActive(gone);
    progressFor(profiles, gone).recordCompletion(1, 900, 10_000, 900);
    progressFor(profiles, keep).recordCompletion(1, 500, 10_000, 500);

    profiles.remove(gone);
    expect(profiles.active.id).toBe(keep);
    expect(storage.keys().some((key) => key.includes(gone))).toBe(false);
    expect(progressFor(profiles, keep).highScore).toBe(500);
  });

  it('refuses to delete the last profile', () => {
    const profiles = store();
    expect(() => profiles.remove(profiles.active.id)).toThrow(/last profile/);
  });

  it('recovers from a corrupt profile registry', () => {
    const storage = memoryBoardStorage({ [PROFILES_KEY]: '{nope' });
    expect(store(storage).profiles.map((p) => p.name)).toEqual(['Player 1']);
  });

  it('repairs an active id that no longer exists', () => {
    const storage = memoryBoardStorage({
      [PROFILES_KEY]: JSON.stringify({
        version: 1,
        activeId: 'ghost',
        profiles: [{ id: 'a', name: 'Ann', createdAt: 1 }],
      }),
    });
    expect(store(storage).active.name).toBe('Ann');
  });
});

describe('ProgressionStore.useStorage', () => {
  it('reloads from the new profile’s save', () => {
    const profiles = store();
    const first = profiles.active.id;
    const second = profiles.create('Sasha').id;
    progressFor(profiles, first).recordCompletion(3, 900, 10_000, 2700);

    const progress = progressFor(profiles, second);
    expect(progress.highestUnlockedLevel).toBe(1);
    progress.useStorage(profiles.gameStorage(GAME, first));
    expect(progress.highestUnlockedLevel).toBe(4);
    expect(progress.levelsCleared).toBe(1);
  });
});

describe('buildLeaderboard', () => {
  it('ranks profiles by best run, skips players with no score, and marks the active one', () => {
    let t = 0;
    const profiles = store(memoryBoardStorage(), () => (t += 1));
    const p1 = profiles.active.id;
    const ann = profiles.create('Ann').id;
    const bo = profiles.create('Bo').id;
    profiles.create('Newbie');

    progressFor(profiles, p1).recordCompletion(1, 900, 10_000, 900);
    progressFor(profiles, ann).recordCompletion(1, 900, 10_000, 900);
    progressFor(profiles, ann).recordCompletion(2, 900, 10_000, 4100);
    progressFor(profiles, bo).recordCompletion(1, 900, 10_000, 900);
    profiles.setActive(bo);

    const rows = buildLeaderboard(profiles, MAZE_AND_RABBITS);
    expect(rows.map((row) => [row.rank, row.name, row.score])).toEqual([
      [1, 'Ann', 4100],
      [2, 'Player 1', 900],
      [2, 'Bo', 900],
    ]);
    expect(rows.find((row) => row.isActive)?.name).toBe('Bo');
    expect(rows[0].stats).toEqual([{ label: 'Levels', value: '2/10' }]);
  });

  it('is empty when nobody has scored', () => {
    expect(buildLeaderboard(store(), MAZE_AND_RABBITS)).toEqual([]);
  });
});

describe('MAZE_AND_RABBITS.cardStats', () => {
  it('shows zeroes for a player who has not played yet', () => {
    const profiles = store();
    expect(MAZE_AND_RABBITS.cardStats(profiles.gameStorage(GAME))).toEqual([
      { label: 'Levels cleared', value: '0/10' },
      { label: 'Points earned', value: '0' },
      { label: 'Best run', value: '0' },
    ]);
  });

  it('sums best per-level scores and keeps the best run separately', () => {
    const profiles = store();
    const progress = progressFor(profiles);
    progress.recordCompletion(1, 900, 10_000, 900);
    progress.recordCompletion(1, 700, 9_000, 700);
    progress.recordCompletion(2, 1300, 12_000, 2200);
    const stats = MAZE_AND_RABBITS.cardStats(profiles.gameStorage(GAME));
    expect(stats.map((stat) => stat.value)).toEqual([
      '2/10',
      (2200).toLocaleString(),
      (2200).toLocaleString(),
    ]);
  });
});

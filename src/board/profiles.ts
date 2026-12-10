import { prefixedStorage, type BoardStorage, type KeyValueStore } from './storage';

export const PROFILES_KEY = 'gameboard:profiles';
export const PROFILE_NAME_MAX = 16;
const DEFAULT_PROFILE_NAME = 'Player 1';

export interface Profile {
  id: string;
  name: string;
  createdAt: number;
}

interface ProfilesData {
  version: 1;
  activeId: string;
  profiles: Profile[];
}

/** A game's save that predates profiles; it is moved into the first profile once. */
export interface LegacySave {
  gameId: string;
  key: string;
}

export type ProfileNameError = 'empty' | 'too-long' | 'taken';

export class ProfileNameInvalid extends Error {
  constructor(readonly reason: ProfileNameError) {
    super(`Invalid profile name: ${reason}`);
  }
}

export function profileKeyPrefix(profileId: string): string {
  return `gameboard:profile:${profileId}:`;
}

export function gameKeyPrefix(profileId: string, gameId: string): string {
  return `${profileKeyPrefix(profileId)}${gameId}:`;
}

/** Keys shared by every profile on this device (e.g. sound and control settings). */
export function deviceKeyPrefix(gameId: string): string {
  return `gameboard:device:${gameId}:`;
}

export function normalizeProfileName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

function defaultId(): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `p${Date.now().toString(36)}${random}`;
}

/**
 * Device-local player profiles shared by every game on the board.
 * Each game keeps its own save per profile under `gameboard:profile:<id>:<gameId>:`.
 */
export class ProfileStore {
  private data: ProfilesData;

  constructor(
    private readonly storage: BoardStorage,
    options: { legacy?: LegacySave[]; now?: () => number; newId?: () => string } = {},
  ) {
    this.now = options.now ?? Date.now;
    this.newId = options.newId ?? defaultId;
    const parsed = parseProfiles(storage.getItem(PROFILES_KEY));
    if (parsed) {
      this.data = parsed;
    } else {
      const first = this.makeProfile(DEFAULT_PROFILE_NAME);
      this.data = { version: 1, activeId: first.id, profiles: [first] };
      for (const save of options.legacy ?? []) {
        const raw = storage.getItem(save.key);
        if (raw !== null) storage.setItem(gameKeyPrefix(first.id, save.gameId) + save.key, raw);
      }
      this.persist();
    }
  }

  private readonly now: () => number;
  private readonly newId: () => string;

  get profiles(): readonly Profile[] {
    return this.data.profiles.map((profile) => ({ ...profile }));
  }

  get active(): Profile {
    const found = this.data.profiles.find((profile) => profile.id === this.data.activeId);
    return { ...(found ?? this.data.profiles[0]) };
  }

  /** Storage for one game, scoped to a profile (the active one by default). */
  gameStorage(gameId: string, profileId = this.active.id): KeyValueStore {
    return prefixedStorage(this.storage, gameKeyPrefix(profileId, gameId));
  }

  /** Storage for one game that is shared by every profile on this device. */
  deviceStorage(gameId: string): KeyValueStore {
    return prefixedStorage(this.storage, deviceKeyPrefix(gameId));
  }

  validateName(name: string, exceptId?: string): ProfileNameError | null {
    const clean = normalizeProfileName(name);
    if (clean.length === 0) return 'empty';
    if ([...clean].length > PROFILE_NAME_MAX) return 'too-long';
    const lower = clean.toLocaleLowerCase();
    const taken = this.data.profiles.some(
      (profile) => profile.id !== exceptId && profile.name.toLocaleLowerCase() === lower,
    );
    return taken ? 'taken' : null;
  }

  create(name: string): Profile {
    const error = this.validateName(name);
    if (error) throw new ProfileNameInvalid(error);
    const profile = this.makeProfile(normalizeProfileName(name));
    this.data.profiles.push(profile);
    this.persist();
    return { ...profile };
  }

  rename(id: string, name: string): void {
    const profile = this.find(id);
    const error = this.validateName(name, id);
    if (error) throw new ProfileNameInvalid(error);
    profile.name = normalizeProfileName(name);
    this.persist();
  }

  setActive(id: string): void {
    this.find(id);
    this.data.activeId = id;
    this.persist();
  }

  /** Deletes the profile and all of its game saves. The last profile cannot be removed. */
  remove(id: string): void {
    this.find(id);
    if (this.data.profiles.length <= 1) {
      throw new Error('Cannot remove the last profile');
    }
    this.data.profiles = this.data.profiles.filter((profile) => profile.id !== id);
    if (this.data.activeId === id) this.data.activeId = this.data.profiles[0].id;
    const prefix = profileKeyPrefix(id);
    for (const key of this.storage.keys()) {
      if (key.startsWith(prefix)) this.storage.removeItem(key);
    }
    this.persist();
  }

  private find(id: string): Profile {
    const profile = this.data.profiles.find((item) => item.id === id);
    if (!profile) throw new Error(`Unknown profile: ${id}`);
    return profile;
  }

  private makeProfile(name: string): Profile {
    let id = this.newId();
    while (this.data?.profiles.some((profile) => profile.id === id)) id = this.newId();
    return { id, name, createdAt: this.now() };
  }

  private persist(): void {
    this.storage.setItem(PROFILES_KEY, JSON.stringify(this.data));
  }
}

function parseProfiles(raw: string | null): ProfilesData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ProfilesData>;
    if (!Array.isArray(parsed.profiles)) return null;
    const seen = new Set<string>();
    const profiles: Profile[] = [];
    for (const item of parsed.profiles as unknown[]) {
      if (!item || typeof item !== 'object') continue;
      const { id, name, createdAt } = item as Partial<Profile>;
      if (typeof id !== 'string' || id.length === 0 || seen.has(id)) continue;
      if (typeof name !== 'string' || normalizeProfileName(name).length === 0) continue;
      seen.add(id);
      profiles.push({
        id,
        name: normalizeProfileName(name),
        createdAt: typeof createdAt === 'number' && Number.isFinite(createdAt) ? createdAt : 0,
      });
    }
    if (profiles.length === 0) return null;
    const activeId =
      typeof parsed.activeId === 'string' && seen.has(parsed.activeId)
        ? parsed.activeId
        : profiles[0].id;
    return { version: 1, activeId, profiles };
  } catch {
    return null;
  }
}

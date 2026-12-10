/** Minimal key/value API every game already relies on (a subset of `Storage`). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** What the game board needs on top of that: removal and key listing, for deleting profiles. */
export interface BoardStorage extends KeyValueStore {
  removeItem(key: string): void;
  keys(): string[];
}

export function memoryBoardStorage(initial: Record<string, string> = {}): BoardStorage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
    keys: () => [...data.keys()],
  };
}

/** localStorage when it is usable (private mode / disabled storage can throw), memory otherwise. */
export function browserBoardStorage(): BoardStorage {
  try {
    const storage = window.localStorage;
    const probe = '__gameboard_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return {
      getItem: (key) => storage.getItem(key),
      setItem: (key, value) => storage.setItem(key, value),
      removeItem: (key) => storage.removeItem(key),
      keys: () => {
        const keys: string[] = [];
        for (let i = 0; i < storage.length; i += 1) {
          const key = storage.key(i);
          if (key !== null) keys.push(key);
        }
        return keys;
      },
    };
  } catch {
    return memoryBoardStorage();
  }
}

/** A view of `storage` where every key is transparently prefixed. */
export function prefixedStorage(storage: KeyValueStore, prefix: string): KeyValueStore {
  return {
    getItem: (key) => storage.getItem(prefix + key),
    setItem: (key, value) => storage.setItem(prefix + key, value),
  };
}

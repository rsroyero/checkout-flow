export type JsonStorage<T> = {
  load(): T | null;
  save(value: T): void;
};

export const createJsonStorage = <T>(
  key: string,
  storage: Storage,
): JsonStorage<T> => ({
  load() {
    try {
      const saved = storage.getItem(key);
      return saved ? (JSON.parse(saved) as T) : null;
    } catch {
      return null;
    }
  },
  save(value) {
    storage.setItem(key, JSON.stringify(value));
  },
});

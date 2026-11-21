export const createMemoryStorage = () => {
  const values = new Map()

  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(String(key)) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(String(key)),
    setItem: (key, value) => values.set(String(key), String(value)),
  }
}

export const installBrowserStorage = () => {
  const storage = createMemoryStorage()
  globalThis.localStorage = storage
  globalThis.window = {
    localStorage: storage,
    dispatchEvent: () => true,
  }
  return storage
}

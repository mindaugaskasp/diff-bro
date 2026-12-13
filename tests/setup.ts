// Node 22+ ships a global localStorage (backed by --localstorage-file) that shadows
// jsdom's and does not work in test workers, so each run gets an in-memory one.
class MemoryStorage {
  readonly #entries = new Map<unknown, string>()

  public ['getItem'](key: unknown): string | null {
    return this.#entries.get(key) ?? null
  }

  public setItem(key: unknown, stored: unknown): void {
    this.#entries.set(String(key), String(stored))
  }

  public removeItem(key: unknown): void {
    this.#entries.delete(key)
  }

  public clear(): void {
    this.#entries.clear()
  }

  public key(index: number): string | null {
    return [...this.#entries.keys()].map(String)[index] ?? null
  }

  public get length(): number {
    return this.#entries.size
  }
}

const storage = new MemoryStorage()
for (const target of [globalThis, globalThis.window].filter(Boolean)) {
  Object.defineProperty(target, 'localStorage', { value: storage, configurable: true })
}

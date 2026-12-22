// A few per key in a moving window. A key is forgotten once its window has
// passed, so a flood of made-up keys cannot grow it without end.
export class RateLimit {
  private readonly hits = new Map<string, number[]>()

  public constructor(
    private readonly limit: number,
    private readonly windowMs: number
  ) {}

  // What is turned away is not counted.
  public isAllowed(key: string, now: number): boolean {
    this.prune(now)
    const times = this.hits.get(key) ?? []
    if (times.length >= this.limit) return false
    this.hits.set(key, [...times, now])
    return true
  }

  // Whether a key has had its few, without counting the asking.
  public isSpent(key: string, now: number): boolean {
    this.prune(now)
    return (this.hits.get(key)?.length ?? 0) >= this.limit
  }

  public size(): number {
    return this.hits.size
  }

  private prune(now: number): void {
    for (const [key, times] of this.hits) {
      const live = times.filter((time) => now - time < this.windowMs)
      if (live.length > 0) this.hits.set(key, live)
      else this.hits.delete(key)
    }
  }
}

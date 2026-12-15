// Named JSON values that outlive a launch.
export interface Persistence {
  // What was kept under a name, parsed; null when nothing usable is.
  restore(name: string): unknown
  persist(name: string, state: unknown): void
}

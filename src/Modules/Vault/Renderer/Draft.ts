// What the current diff is shared as, before it is saved.
export interface Draft {
  readonly name: string
  // Null keeps the diff until it is deleted.
  readonly ttlHours: number | null
  readonly snapshot: unknown
  readonly tags?: readonly string[] | undefined
}

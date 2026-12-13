// Text both sides agree on. Each line keeps the ending it arrived with.
export interface StableSegment {
  readonly kind: 'stable'
  readonly raw: readonly string[]
  readonly lines: readonly string[]
}

// A place where the two sides differ, with the ancestor a diff3 conflict shows.
export interface ConflictSegment {
  readonly kind: 'conflict'
  // 1-based, and inclusive of both markers.
  readonly startLine: number
  readonly endLine: number
  readonly oursLabel: string
  readonly theirsLabel: string
  readonly ours: readonly string[]
  readonly theirs: readonly string[]
  readonly ancestor: readonly string[] | null
  readonly oursRaw: readonly string[]
  readonly theirsRaw: readonly string[]
}

export type Segment = StableSegment | ConflictSegment

// A file as git left it in the middle of a merge.
export interface ParsedConflicts {
  readonly segments: readonly Segment[]
}

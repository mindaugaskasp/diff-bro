import type { Version } from './Version'

export interface VersionRow {
  // The place in the entry's history; -1 is the current content.
  readonly index: number
  readonly at: number
}

interface Versioned {
  readonly updatedAt?: number
  readonly history?: readonly Version[]
}

// The history dialog's rail: the current version, then the history newest
// first.
export function versionRows(entry: Versioned | null | undefined): VersionRow[] {
  const past = (entry?.history ?? []).map((version, index) => ({ index, at: version.savedAt }))
  return [{ index: -1, at: entry?.updatedAt ?? 0 }, ...past.toReversed()]
}

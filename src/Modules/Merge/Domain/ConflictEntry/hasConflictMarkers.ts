import { conflictTally } from './conflictTally'

// Whether the file git handed over holds a conflict at all. Without this a
// file with none reads as "nothing left to decide", which lets it be saved
// straight back: telling git a merge succeeded that never happened.
export function hasConflictMarkers(text: string | null | undefined): boolean {
  return conflictTally(text) > 0
}

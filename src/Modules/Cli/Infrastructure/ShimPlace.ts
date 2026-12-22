import type { Place } from './shimTarget'

export interface ShimPlace extends Place {
  // Absent, nothing is known about what would be written now.
  readonly exePath?: string | undefined
  readonly entryPath?: string | null | undefined
}

import type { Inline } from './Inline'

export interface BulletEntry {
  // One for the outermost level.
  readonly depth: number
  readonly inlines: Inline[]
  readonly isTask?: boolean
  readonly isChecked?: boolean
}

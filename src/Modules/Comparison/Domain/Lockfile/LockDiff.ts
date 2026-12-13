import type { SemverStep } from './semverStep'

export type LockMove = 'added' | 'removed' | 'bumped' | 'downgraded'

export interface LockRow {
  readonly name: string
  readonly status: LockMove
  readonly from: string
  readonly to: string
  readonly step: SemverStep
  readonly isDirect: boolean
  readonly isDev: boolean
  readonly license: string
  readonly isLicenseChanged: boolean
}

export interface LockDiff {
  readonly rows: LockRow[]
  readonly stats: Record<LockMove, number>
  readonly directCount: number
  // Both sides say which packages were asked for.
  readonly hasDirectSplit: boolean
  readonly isIdentical: boolean
}

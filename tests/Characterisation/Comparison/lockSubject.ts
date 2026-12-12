// The one file that knows where lockfiles are read and compared: the six
// formats a lockfile's name can mean, the dependency set each describes, and
// what moved between two of them. The suite beside it is frozen through the
// conversion; only these bindings move.
import * as diffing from '../../../src/renderer/src/utils/lockfile/lockDiff.js'
import * as pairing from '../../../src/renderer/src/utils/lockfile/lockPair.js'
import * as parsing from '../../../src/renderer/src/utils/lockfile/parse.js'
import * as pnpm from '../../../src/renderer/src/utils/lockfile/pnpm.js'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

export interface LockPackage {
  readonly name: string
  readonly version: string
  // The manifest asked for it, and it is not merely something that came along.
  readonly isDirect: boolean
  readonly isDev: boolean
  readonly license: string
  readonly resolved: string
}

export interface Lock {
  readonly kind: string
  readonly packages: LockPackage[]
  // The file says which packages were asked for.
  readonly hasDirectSplit: boolean
  // It held more entries than a dependency list is read as.
  readonly isTruncated: boolean
}

interface LegacyLock {
  kind: string
  packages: Fields[]
  ['knowsDirect']: boolean
  ['truncated']: boolean
}

const packageOf = (legacy: Fields): LockPackage => {
  const { direct, dev, ...rest } = legacy
  return {
    ...(rest as Omit<LockPackage, 'isDirect' | 'isDev'>),
    isDirect: direct === true,
    isDev: dev === true
  }
}

const lockOf = (legacy: LegacyLock | null): Lock | null =>
  legacy && {
    kind: legacy.kind,
    packages: legacy.packages.map(packageOf),
    hasDirectSplit: legacy.knowsDirect,
    isTruncated: legacy.truncated
  }

// The file names that are lockfiles, each with the ecosystem it belongs to.
export const LOCK_NAMES: readonly { name: string; kind: string }[] = (
  parsing.LOCKFILE_KINDS as { name: string; kind: string }[]
).map(({ name, kind }) => ({ name, kind }))

export const lockKindOf = (fileName: unknown): string | null =>
  (run(parsing.lockfileKind, fileName) as { kind: string } | null)?.kind ?? null

export const parsedLock = (text: unknown, fileName: unknown): Lock | null =>
  lockOf(run(parsing.parseLockfile, text, fileName))

export const splitPackageKey = (key: unknown): { name: string; version: string } | null =>
  run(pnpm.splitPackageKey, key)

interface Side {
  readonly name?: string
  readonly content?: string
}

// Both sides as lockfiles of one ecosystem, or null.
export function lockPairOf(
  left: Side | null,
  right: Side | null
): { left: Lock; right: Lock } | null {
  const pair = run(pairing.lockPairOf, left, right) as {
    left: LegacyLock
    right: LegacyLock
  } | null
  const sides = pair && [lockOf(pair.left), lockOf(pair.right)]
  const [first, second] = sides ?? []
  return first && second ? { left: first, right: second } : null
}

export const semverStep = (from: unknown, until: unknown): string =>
  run(diffing.semverStep, from, until)

export interface LockRow {
  readonly name: string
  readonly status: 'added' | 'removed' | 'bumped' | 'downgraded'
  readonly from: string
  readonly to: string
  readonly step: string
  readonly isDirect: boolean
  readonly isDev: boolean
  readonly license: string
  readonly isLicenseChanged: boolean
}

export interface LockDiff {
  readonly rows: LockRow[]
  readonly stats: Record<LockRow['status'], number>
  readonly directCount: number
  readonly hasDirectSplit: boolean
  readonly isIdentical: boolean
}

// A lock as a case states it: packages by `name@version`, marked with what
// follows a space: `direct`, `dev`, or a licence.
export function lockWith(specs: readonly string[], hasDirectSplit = true): Lock {
  const packages = specs.map((spec) => {
    const [pinned = '', ...marks] = spec.split(' ')
    const split = pinned.lastIndexOf('@')
    const license = marks.find((mark) => mark !== 'direct' && mark !== 'dev') ?? ''
    return {
      name: pinned.slice(0, split),
      version: pinned.slice(split + 1),
      isDirect: marks.includes('direct'),
      isDev: marks.includes('dev'),
      license,
      resolved: ''
    }
  })
  return { kind: 'npm', packages, hasDirectSplit, isTruncated: false }
}

const legacyLock = (lock: Lock | null): object | null =>
  lock && {
    kind: lock.kind,
    knowsDirect: lock.hasDirectSplit,
    truncated: lock.isTruncated,
    packages: lock.packages.map(({ isDirect, isDev, ...rest }) => ({
      ...rest,
      direct: isDirect,
      dev: isDev
    }))
  }

export function lockDiff(left: Lock | null, right: Lock | null): LockDiff {
  const told: Fields & { rows: Fields[] } = run(
    diffing.diffLocks,
    legacyLock(left),
    legacyLock(right)
  )
  const rows = told.rows.map(({ direct, dev, licenseChanged, ...rest }) => ({
    ...(rest as Omit<LockRow, 'isDirect' | 'isDev' | 'isLicenseChanged'>),
    isDirect: direct === true,
    isDev: dev === true,
    isLicenseChanged: licenseChanged === true
  }))
  return {
    rows,
    stats: told['stats'] as LockDiff['stats'],
    directCount: told['directCount'] as number,
    hasDirectSplit: told['knowsDirect'] === true,
    isIdentical: told['identical'] === true
  }
}

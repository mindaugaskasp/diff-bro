// The one file that knows where lockfiles are read and compared: the six
// formats a lockfile's name can mean, the dependency set each describes, and
// what moved between two of them. The suite beside it is frozen through the
// conversion; only these bindings move.
import { parse as parseYaml } from 'yaml'
import { diffLocks } from '../../../src/Modules/Comparison/Domain/Lockfile/diffLocks'
import type { Lock } from '../../../src/Modules/Comparison/Domain/Lockfile/Lock'
import type { LockDiff } from '../../../src/Modules/Comparison/Domain/Lockfile/LockDiff'
import { lockfileKind } from '../../../src/Modules/Comparison/Domain/Lockfile/lockfileKind'
import { LOCKFILE_KINDS } from '../../../src/Modules/Comparison/Domain/Lockfile/lockfileKinds'
import { lockPairOf as modulePairOf } from '../../../src/Modules/Comparison/Domain/Lockfile/lockPairOf'
import { parseLockfile } from '../../../src/Modules/Comparison/Domain/Lockfile/parseLockfile'
import { semverStep as moduleStep } from '../../../src/Modules/Comparison/Domain/Lockfile/semverStep'
import { splitPackageKey as moduleSplit } from '../../../src/Modules/Comparison/Domain/Lockfile/splitPackageKey'
import type { LockPackage } from '../../../src/Modules/Comparison/Domain/Lockfile/LockPackage'

export type { Lock, LockDiff, LockPackage }

// The file names that are lockfiles, each with the ecosystem it belongs to.
export const LOCK_NAMES: readonly { name: string; kind: string }[] = LOCKFILE_KINDS.map(
  ({ name, kind }) => ({ name, kind })
)

export const lockKindOf = (fileName: unknown): string | null => lockfileKind(fileName)?.kind ?? null

export const parsedLock = (text: unknown, fileName: unknown): Lock | null =>
  parseLockfile(text, fileName, parseYaml)

export const splitPackageKey = (key: unknown): { name: string; version: string } | null =>
  moduleSplit(String(key))

interface Side {
  readonly name?: string
  readonly content?: string
}

// Both sides as lockfiles of one ecosystem, or null.
export const lockPairOf = (
  left: Side | null,
  right: Side | null
): { left: Lock; right: Lock } | null => modulePairOf(left, right, parseYaml)

export const semverStep = (from: unknown, until: unknown): string => moduleStep(from, until)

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

export const lockDiff = (left: Lock | null, right: Lock | null): LockDiff => diffLocks(left, right)

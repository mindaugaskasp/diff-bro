import type { LockDiff, LockMove, LockRow } from './LockDiff'
import { lockRow } from './lockRow'
import { versionOrder } from './versionOrder'
import type { LockPackage } from './LockPackage'
import type { ParsedLock } from './ParsedLock'

type Versions = ReadonlyMap<string, LockPackage>

const RANK: Record<LockMove, number> = { added: 0, removed: 1, bumped: 2, downgraded: 3 }
const NONE: Versions = new Map()

// A name can be installed at more than one version at once, so a side is a
// set of versions for each name.
function versionsByName(lock: ParsedLock | null): Map<string, Map<string, LockPackage>> {
  const names = new Map<string, Map<string, LockPackage>>()
  for (const pinned of lock?.packages ?? []) {
    const versions = names.get(pinned.name) ?? new Map<string, LockPackage>()
    names.set(pinned.name, versions.set(pinned.version, pinned))
  }
  return names
}

// The versions only this side holds, oldest first. What both sides hold did
// not move, whatever else did.
const soleVersions = (own: Versions, other: Versions): LockPackage[] =>
  [...own]
    .filter(([version]) => !other.has(version))
    .toSorted(([first], [second]) => versionOrder(first, second))
    .map(([, pinned]) => pinned)

// The gone and the come are paired in version order; what is left over on
// either side was removed or added.
function rowsOfName(left: Versions, right: Versions): LockRow[] {
  const [gone, come] = [soleVersions(left, right), soleVersions(right, left)]
  const paired = Math.min(gone.length, come.length)
  return [
    ...gone.slice(0, paired).map((from, pair) => lockRow(from, come[pair])),
    ...gone.slice(paired).map((from) => lockRow(from, null)),
    ...come.slice(paired).map((until) => lockRow(null, until))
  ]
}

// What was asked for comes first: it is the part a reader can act on.
function rowOrder(first: LockRow, second: LockRow): number {
  if (first.isDirect !== second.isDirect) return first.isDirect ? -1 : 1
  if (first.name !== second.name) return first.name < second.name ? -1 : 1
  return RANK[first.status] - RANK[second.status]
}

// What changed between two lockfiles, as the moves of the dependencies they
// describe and not the thousands of lines they are written in.
export function diffLocks(left: ParsedLock | null, right: ParsedLock | null): LockDiff {
  const [before, after] = [versionsByName(left), versionsByName(right)]
  const names = [...new Set([...before.keys(), ...after.keys()])]
  const rows = names.flatMap((name) =>
    rowsOfName(before.get(name) ?? NONE, after.get(name) ?? NONE)
  )
  const stats = { added: 0, removed: 0, bumped: 0, downgraded: 0 }
  for (const row of rows) stats[row.status] += 1
  return {
    rows: rows.toSorted(rowOrder),
    stats,
    directCount: rows.filter((row) => row.isDirect).length,
    // One side guessing is the same as not knowing.
    hasDirectSplit: left?.hasDirectSplit === true && right?.hasDirectSplit === true,
    isIdentical: rows.length === 0
  }
}

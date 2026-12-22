import type { LockMove, LockRow } from './LockDiff'
import { type SemverStep, semverStep } from './semverStep'
import { versionOrder } from './versionOrder'
import { versionTriple } from './versionTriple'
import type { LockPackage } from './LockPackage'

// Two versions that cannot be read are a bump: nothing says it went back.
function moveOf(from: LockPackage, until: LockPackage): LockMove {
  const isReadable = versionTriple(from.version) !== null && versionTriple(until.version) !== null
  return isReadable && versionOrder(until.version, from.version) < 0 ? 'downgraded' : 'bumped'
}

function statusOf(
  from: LockPackage | null | undefined,
  until: LockPackage | null | undefined
): LockMove {
  if (from && until) return moveOf(from, until)
  return from ? 'removed' : 'added'
}

const licenseOf = (pinned: LockPackage | null | undefined): string => pinned?.license ?? ''
const versionOf = (pinned: LockPackage | null | undefined): string => pinned?.version ?? ''

// A licence changed only where both sides stated one: a lockfile that never
// records licences must not say every package was relicensed.
function isRelicensed(
  from: LockPackage | null | undefined,
  until: LockPackage | null | undefined
): boolean {
  const [was, now] = [licenseOf(from), licenseOf(until)]
  return was !== '' && now !== '' && was !== now
}

const stepOf = (
  from: LockPackage | null | undefined,
  until: LockPackage | null | undefined
): SemverStep => (from && until ? semverStep(from.version, until.version) : 'unknown')

const NO_PACKAGE = { name: '', isDirect: false, isDev: false, license: '' }

// One move of one package. The side that survives describes the row: what
// the package is after the change, or what it was when it went.
export function lockRow(
  from: LockPackage | null | undefined,
  until: LockPackage | null | undefined
): LockRow {
  const { name, isDirect, isDev, license } = until ?? from ?? NO_PACKAGE
  const [status, step] = [statusOf(from, until), stepOf(from, until)]
  const isLicenseChanged = isRelicensed(from, until)
  const moved = { from: versionOf(from), to: versionOf(until) }
  return { name, status, ...moved, step, isDirect, isDev, license, isLicenseChanged }
}

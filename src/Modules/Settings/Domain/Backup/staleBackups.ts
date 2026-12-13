import type { BackupCopy } from './BackupCopy'

const DAY_MS = 86_400_000

// The backups a prune of this age would remove.
export function staleBackups(
  copies: readonly BackupCopy[],
  { days, now }: { readonly days: number; readonly now: number }
): readonly BackupCopy[] {
  const cutoff = now - days * DAY_MS
  return copies.filter((copy) => copy.at < cutoff)
}

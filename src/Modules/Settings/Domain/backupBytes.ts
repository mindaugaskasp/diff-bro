import type { BackupCopy } from './BackupCopy'

export function backupBytes(copies: readonly BackupCopy[]): number {
  return copies.reduce((total, copy) => total + copy.bytes, 0)
}

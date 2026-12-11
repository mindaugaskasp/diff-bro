import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { BackupContents } from '../Domain/BackupContents'
import { backupName } from '../Domain/backupName'
import { backupPayload } from '../Domain/backupPayload'
import { backupTime } from '../Domain/backupTime'
import { isBackup } from '../Domain/isBackup'
import { isDue } from '../Domain/isDue'
import { KEEP_GENERATIONS } from '../Domain/keepGenerations'
import { WINDOW_HOURS } from '../Domain/windowHours'
import type { BackupFolder } from './Ports/BackupFolder'
import type { StoreFiles } from './Ports/StoreFiles'

export interface Listed {
  readonly name: string
  readonly at: number
  readonly bytes: number
}

export type Taken =
  | { readonly kind: 'written'; readonly name: string }
  | { readonly kind: 'skipped'; readonly why: 'off' | 'not-due' | 'nothing-to-back-up' }
  | { readonly kind: 'failed' }

export type OpenError = 'not-a-backup' | 'unreadable'
export type RestoreError = OpenError | 'write-failed'

export interface BackupSettings {
  readonly autoBackup?: unknown
  readonly autoBackupHours?: unknown
}

export interface RollingPorts {
  readonly folder: BackupFolder
  readonly stores: StoreFiles
  // Read at each save: the setting can change while the app runs.
  readonly settings: () => BackupSettings
}

const DAY_MS = 86_400_000

function parsedBackup(text: string | null): Result<BackupContents, OpenError> {
  if (text === null) return err('unreadable')
  try {
    const parsed: unknown = JSON.parse(text)
    return isBackup(parsed) ? ok(parsed) : err('not-a-backup')
  } catch {
    return err('unreadable')
  }
}

// Rolling local backups of the two stores that hold work that cannot be got
// back: snippets, and saved diffs that were kept.
export class RollingBackupService {
  // In memory, not on disk: the window is a rate limit, and a missed backup
  // after a restart is one extra backup, never a lost one.
  private lastMoment: number | null = null

  public constructor(private readonly ports: RollingPorts) {}

  // Newest first. Only names that parse as a backup of ours are ever listed, so
  // anything else sharing the folder is never rotated, pruned or restored.
  public backups(): Listed[] {
    return this.ports.folder
      .files()
      .flatMap((file) => {
        const moment = backupTime(file.name)
        return moment === null ? [] : [{ name: file.name, at: moment, bytes: file.bytes }]
      })
      .toSorted((first, second) => second.at - first.at)
  }

  // Called after a save, so backups follow real changes and not a clock.
  public backupIfDue(now: number): Taken {
    const settings = this.ports.settings()
    if (settings.autoBackup === false) return { kind: 'skipped', why: 'off' }
    const hours = settings.autoBackupHours ?? WINDOW_HOURS.fallback
    if (!isDue(this.lastMoment, hours, now)) return { kind: 'skipped', why: 'not-due' }
    const taken = this.takeFromStores(now)
    if (taken.kind === 'written') this.lastMoment = now
    return taken
  }

  public take(payload: BackupContents): Taken {
    const name = backupName(payload.at)
    const stored = this.ports.folder.store(name, JSON.stringify(payload))
    if (!stored.ok) return { kind: 'failed' }
    this.rotate()
    return { kind: 'written', name }
  }

  // Trims by count; says nothing about age or bytes.
  public rotate(keep = KEEP_GENERATIONS): number {
    const stale = this.backups().slice(Math.max(0, keep))
    for (const backup of stale) this.ports.folder.remove(backup.name)
    return stale.length
  }

  // Takes an age, never a file name: the caller cannot name a file to remove.
  public pruneOlderThan(days: number, now: number): { removed: number; freed: number } {
    const cutoff = now - days * DAY_MS
    const stale = days > 0 ? this.backups().filter((backup) => backup.at < cutoff) : []
    const removed = stale.filter((backup) => this.ports.folder.remove(backup.name).ok)
    return {
      removed: removed.length,
      freed: removed.reduce((bytes, backup) => bytes + backup.bytes, 0)
    }
  }

  public open(name: string): Result<BackupContents, OpenError> {
    if (backupTime(name) === null) return err('not-a-backup')
    return parsedBackup(this.ports.folder.textOf(name))
  }

  // Writes both store files from one backup. Nothing is decrypted on either
  // side, so a restore cannot stop halfway with one store of each generation.
  public restore(name: string): Result<{ diffs: number; snippets: number }, RestoreError> {
    const backup = this.open(name)
    if (!backup.ok) return backup
    const { vault, snippets } = backup.value
    try {
      this.ports.stores.replace('vault', vault)
      this.ports.stores.replace('snippets', snippets)
    } catch {
      return err('write-failed')
    }
    return ok({ diffs: vault.entries.length, snippets: snippets.entries.length })
  }

  private takeFromStores(now: number): Taken {
    const vault = this.ports.stores.storeOf('vault')
    const snippets = this.ports.stores.storeOf('snippets')
    if (!vault && !snippets) return { kind: 'skipped', why: 'nothing-to-back-up' }
    return this.take(backupPayload(vault, snippets, now))
  }
}

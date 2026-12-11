import { describe, expect, it } from 'vitest'
import type { BackupFolder } from '../../../../src/Modules/Backup/Application/Ports/BackupFolder'
import { RollingBackupService } from '../../../../src/Modules/Backup/Application/RollingBackupService'
import { backupName } from '../../../../src/Modules/Backup/Domain/backupName'
import { backupPayload } from '../../../../src/Modules/Backup/Domain/backupPayload'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

const NOON = Date.UTC(2026, 6, 30, 12)
const DAY = 86_400_000
const KEPT = { id: 'kept', expiresAt: null }

type Stored = ReturnType<BackupFolder['store']>

interface Desk {
  readonly service: RollingBackupService
  readonly kept: Map<string, string>
  readonly replaced: unknown[]
}

function deskWith(canWrite: (name: string) => boolean = () => true): Desk {
  const kept = new Map<string, string>()
  const replaced: unknown[] = []
  const folder: BackupFolder = {
    files: () => [...kept].map(([name, text]) => ({ name, bytes: text.length })),
    store: (name, text): Stored => {
      kept.set(name, text)
      return ok(null)
    },
    textOf: (name) => kept.get(name) ?? null,
    remove: (name): Stored => (kept.delete(name) ? ok(null) : err('failed'))
  }
  const service = new RollingBackupService({
    folder,
    stores: {
      storeOf: (): unknown => ({ entries: [KEPT] }),
      replace: (name, store): void => {
        if (!canWrite(name)) throw new Error('read-only')
        replaced.push([name, store])
      }
    },
    settings: (): Record<string, unknown> => ({})
  })
  return { service, kept, replaced }
}

describe('RollingBackupService', () => {
  it('answers a write failure as a code, with nothing of the reason', () => {
    const desk = deskWith((name) => name !== 'snippets')
    desk.service.take(backupPayload({ entries: [KEPT] }, { entries: [] }, NOON))
    expect(desk.service.restore(backupName(NOON))).toEqual(err('write-failed'))
  })

  it('counts as freed only what it could remove', () => {
    const desk = deskWith()
    desk.kept.set(backupName(NOON - 10 * DAY), 'x'.repeat(4))
    desk.kept.set(backupName(NOON - 9 * DAY), 'x'.repeat(6))
    desk.kept.set('diffbro-backup-notes.json', 'x'.repeat(100))
    expect(desk.service.pruneOlderThan(7, NOON)).toEqual({ removed: 2, freed: 10 })
    expect([...desk.kept.keys()]).toEqual(['diffbro-backup-notes.json'])
  })

  it('remembers the last backup only when it was written', () => {
    const failing = new RollingBackupService({
      folder: {
        files: (): [] => [],
        store: (): Stored => err('failed'),
        textOf: (): null => null,
        remove: (): Stored => ok(null)
      },
      stores: { storeOf: (): unknown => ({ entries: [] }), replace: (): void => undefined },
      settings: (): Record<string, unknown> => ({ autoBackupHours: 24 })
    })
    expect(failing.backupIfDue(NOON)).toEqual({ kind: 'failed' })
    expect(failing.backupIfDue(NOON + 1)).toEqual({ kind: 'failed' })
  })

  it('writes the vault before the snippets, both from the one backup', () => {
    const desk = deskWith()
    desk.service.take(backupPayload({ entries: [KEPT] }, { tags: { a: 1 }, entries: [1, 2] }, NOON))
    expect(desk.service.restore(backupName(NOON))).toEqual(ok({ diffs: 1, snippets: 2 }))
    expect(desk.replaced).toEqual([
      ['vault', { entries: [KEPT] }],
      ['snippets', { tags: { a: 1 }, entries: [1, 2] }]
    ])
  })
})

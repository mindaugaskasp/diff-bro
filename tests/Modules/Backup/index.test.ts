import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strFromU8, unzipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BACKUP_ENTRY } from '../../../src/Modules/Backup/Domain/backupEntry'
import { type BackupModule, startBackup } from '../../../src/Modules/Backup/index'
import type { KeyDeriver } from '../../../src/Shared/Ports/KeyDeriver'

const COST = { N: 2, r: 1, p: 1 }

const keyDeriver: KeyDeriver = {
  pinnedCost: COST,
  costFrom: () => COST,
  deriveKey: (passphrase) => Promise.resolve(Buffer.from(passphrase.padEnd(32, '.')))
}

let root = ''
let appDirectory = ''

const backupModule = (): BackupModule =>
  startBackup({
    keyDeriver,
    appDirectory: () => appDirectory,
    storeFilePath: (fileName) => join(appDirectory, fileName),
    backupSettings: () => ({ autoBackup: false })
  })

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-backup-module-'))
  appDirectory = join(root, 'app')
  mkdirSync(appDirectory)
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('startBackup', () => {
  it('zips the sealed archive as its one entry at the path asked for', () => {
    const target = join(root, 'out.zip')
    expect(backupModule().zipArchive(target, 'sealed-blob')).toEqual({ ok: true, value: target })
    const entries = unzipSync(readFileSync(target))
    expect(Object.keys(entries)).toEqual([BACKUP_ENTRY])
    expect(strFromU8(entries[BACKUP_ENTRY] ?? new Uint8Array())).toBe('sealed-blob')
  })

  it('asks where the data directory is at each zip, and refuses a path inside it', () => {
    const backups = backupModule()
    appDirectory = root
    const answer = backups.zipArchive(join(root, 'out.zip'), 'sealed-blob')
    expect(answer.ok).toBe(false)
  })
})

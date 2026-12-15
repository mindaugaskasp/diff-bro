import { mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BackupFolderGateway } from '../../../../src/Modules/Backup/Infrastructure/BackupFolderGateway'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

let root = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-folder-test-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('BackupFolderGateway', () => {
  it('answers for a folder that is not there, and never throws', () => {
    const missing = new BackupFolderGateway(() => join(root, 'missing'))
    expect(missing.files()).toEqual([])
    expect(missing.textOf('a.json')).toBeNull()
    expect(missing.remove('a.json')).toEqual(ok(null))
  })

  it.skipIf(process.platform === 'win32')('lists past an entry it cannot stat', () => {
    const folder = new BackupFolderGateway(() => join(root, 'backups'))
    folder.store('a.json', '{}')
    symlinkSync(join(root, 'gone.json'), join(root, 'backups', 'dangling.json'))
    expect(folder.files()).toEqual([{ name: 'a.json', bytes: 2 }])
  })

  it('answers a failure when the folder cannot be made', () => {
    writeFileSync(join(root, 'file'), 'x')
    const blocked = new BackupFolderGateway(() => join(root, 'file', 'backups'))
    expect(blocked.store('a.json', '{}')).toEqual(err('failed'))
  })

  it('makes the folder, stores a file only its owner can read, and reads it back', () => {
    const folder = new BackupFolderGateway(() => join(root, 'backups'))
    expect(folder.store('a.json', '{"a":1}')).toEqual(ok(null))
    expect(folder.files()).toEqual([{ name: 'a.json', bytes: 7 }])
    expect(folder.textOf('a.json')).toBe('{"a":1}')
    if (process.platform !== 'win32') {
      expect(statSync(join(root, 'backups', 'a.json')).mode & 0o777).toBe(0o600)
    }
    expect(folder.remove('a.json')).toEqual(ok(null))
    expect(folder.files()).toEqual([])
  })

  it('asks where the folder is each time', () => {
    let name = 'first'
    const folder = new BackupFolderGateway(() => join(root, name))
    folder.store('a.json', 'x')
    name = 'second'
    expect(folder.files()).toEqual([])
  })
})

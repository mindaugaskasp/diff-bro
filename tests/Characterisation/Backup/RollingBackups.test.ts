import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  KEEP_GENERATIONS,
  WINDOW_HOURS,
  backupDirectory,
  backupIfDue,
  backupName,
  backupPayload,
  backupTime,
  clampWindowHours,
  isDue,
  launchApp,
  backupsIn,
  listedBackups,
  pruneBackups,
  pruneOlderThan,
  openBackup,
  restoreBackup,
  rotate,
  takeBackup
} from './subject'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const NOON = Date.UTC(2026, 6, 30, 12, 0, 0)

const KEPT = { id: 'kept', expiresAt: null, box: 'CIPHERTEXT-1' }
const EXPIRING = { id: 'expiring', expiresAt: NOON + DAY, box: 'CIPHERTEXT-2' }
const VAULT = { entries: [KEPT, EXPIRING], more: 'ignored' }
const SNIPPETS = { tags: { sql: { color: 'red' } }, entries: [{ id: 's1', box: 'CIPHERTEXT-3' }] }

let root = ''

const namesIn = (directory: string): string[] => readdirSync(directory).toSorted()

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-backup-test-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('a backup name', () => {
  it('is refused when it is not one of ours', () => {
    for (const name of [
      'vault.json',
      'diffbro-backup-.json',
      'diffbro-backup-20260730T120000.json.bak',
      'x-diffbro-backup-20260730T120000.json',
      '../diffbro-backup-20260730T120000.json',
      'diffbro-backup-20260730T1200.json',
      'diffbro-backup-20261340T120000.json',
      '',
      null,
      undefined,
      42
    ]) {
      expect(backupTime(name)).toBeNull()
    }
  })

  it('is the moment in UTC, padded, and reads back to it', () => {
    expect(backupName(NOON)).toBe('diffbro-backup-20260730T120000.json')
    expect(backupName(Date.UTC(2026, 0, 2, 3, 4, 5))).toBe('diffbro-backup-20260102T030405.json')
    expect(backupTime(backupName(NOON))).toBe(NOON)
    expect(backupTime(backupName(NOON + 999))).toBe(NOON)
  })

  it('sorts as text in the order of time', () => {
    const moments = [NOON + 5 * DAY, NOON, NOON + HOUR, Date.UTC(2027, 0, 1)]
    const names = moments.map(backupName)
    expect(names.toSorted()).toEqual(moments.toSorted((a, b) => a - b).map(backupName))
  })
})

describe('the backup window', () => {
  it('is one to twenty-four hours, six when the setting is no number', () => {
    expect(WINDOW_HOURS).toEqual({ min: 1, max: 24, fallback: 6 })
    expect([0, -3, 0.4, 1, 6.4, 6.5, 24, 25, 9999].map(clampWindowHours)).toEqual([
      1, 1, 1, 1, 6, 7, 24, 24, 24
    ])
    expect(['abc', undefined, Number.NaN, Infinity, {}].map(clampWindowHours)).toEqual([
      6, 6, 6, 6, 6
    ])
    expect(clampWindowHours('12')).toBe(12)
    expect(clampWindowHours(null)).toBe(1)
  })

  it('is due at once when nothing was backed up, and then only once it has elapsed', () => {
    expect(isDue(null, 6, NOON)).toBe(true)
    expect(isDue(0, 6, NOON)).toBe(true)
    expect(isDue(NOON, 6, NOON + 6 * HOUR - 1)).toBe(false)
    expect(isDue(NOON, 6, NOON + 6 * HOUR)).toBe(true)
  })

  it('is judged against the clamped window', () => {
    expect(isDue(NOON, 0, NOON + HOUR - 1)).toBe(false)
    expect(isDue(NOON, 0, NOON + HOUR)).toBe(true)
    expect(isDue(NOON, 500, NOON + 24 * HOUR)).toBe(true)
    expect(isDue(NOON, 'nonsense', NOON + 6 * HOUR)).toBe(true)
  })
})

describe('what a backup holds', () => {
  // An expiring diff was asked to die; restoring it months later would undo that.
  it('leaves out every diff that expires, and anything that is not an entry', () => {
    const vault = { entries: [KEPT, EXPIRING, null, { id: 'zero', expiresAt: 0 }, { id: 'none' }] }
    expect(backupPayload(vault, SNIPPETS, NOON)).toEqual({
      format: 'diffbro-backup/1',
      at: NOON,
      vault: { entries: [KEPT] },
      snippets: SNIPPETS
    })
  })

  it('carries each kept entry as it is, never re-encoded', () => {
    expect(backupPayload(VAULT, SNIPPETS, NOON).vault.entries[0]).toBe(KEPT)
  })

  it('survives a missing or empty store', () => {
    const empty = {
      format: 'diffbro-backup/1',
      at: 1,
      vault: { entries: [] },
      snippets: { tags: {}, entries: [] }
    }
    expect(backupPayload(null, null, 1)).toEqual(empty)
    expect(backupPayload({}, {}, 1)).toEqual(empty)
    expect(backupPayload(undefined, { entries: [1] }, 1)).toEqual({
      ...empty,
      snippets: { tags: {}, entries: [1] }
    })
  })
})

describe('backups on disk', () => {
  it('lists nothing for a folder that does not exist', () => {
    expect(backupsIn(join(root, 'missing'))).toEqual([])
    expect(rotate(join(root, 'missing'))).toBe(0)
    expect(pruneOlderThan(join(root, 'missing'), 7, NOON)).toEqual({ removed: 0, freed: 0 })
  })

  it('answers a failure when the folder cannot be made, and never throws', () => {
    writeFileSync(join(root, 'file'), 'x')
    expect(
      takeBackup(join(root, 'file', 'backups'), { vault: VAULT, snippets: SNIPPETS, at: NOON })
    ).toEqual({
      kind: 'failed'
    })
  })

  it('refuses to read what is not a backup, by name or by shape', () => {
    writeFileSync(join(root, 'notes.json'), '{}')
    const stampedFile = (text: string, moment: number): string => {
      writeFileSync(join(root, backupName(moment)), text)
      return backupName(moment)
    }
    expect(openBackup(root, 'notes.json')).toEqual({ kind: 'refused', code: 'not-a-backup' })
    expect(openBackup(root, '../notes.json')).toEqual({ kind: 'refused', code: 'not-a-backup' })
    expect(openBackup(root, backupName(NOON))).toEqual({ kind: 'refused', code: 'unreadable' })
    expect(openBackup(root, stampedFile('not json', NOON))).toEqual({
      kind: 'refused',
      code: 'unreadable'
    })
    for (const [index, shape] of [
      null,
      {},
      { format: 'diffbro-backup/2', vault: { entries: [] }, snippets: { entries: [] } },
      { format: 'diffbro-backup/1', vault: {}, snippets: { entries: [] } },
      { format: 'diffbro-backup/1', vault: { entries: [] }, snippets: { entries: 'x' } },
      { format: 'diffbro-backup/1', vault: { entries: [] } }
    ].entries()) {
      const name = stampedFile(JSON.stringify(shape), NOON + (index + 1) * HOUR)
      expect(openBackup(root, name)).toEqual({ kind: 'refused', code: 'not-a-backup' })
    }
  })

  it('writes a backup only its owner can read, and reads it back', () => {
    const directory = join(root, 'backups')
    expect(takeBackup(directory, { vault: VAULT, snippets: SNIPPETS, at: NOON })).toEqual({
      kind: 'written',
      name: backupName(NOON)
    })
    expect(openBackup(directory, backupName(NOON))).toEqual({
      kind: 'read',
      vault: { entries: [KEPT] },
      snippets: SNIPPETS
    })
    if (process.platform !== 'win32') {
      expect(statSync(join(directory, backupName(NOON))).mode & 0o777).toBe(0o600)
    }
  })

  it('lists its own files only, newest first, with their size', () => {
    for (const moment of [NOON, NOON + 2 * HOUR, NOON + HOUR]) {
      takeBackup(root, { vault: VAULT, snippets: SNIPPETS, at: moment })
    }
    writeFileSync(join(root, 'notes.txt'), 'not ours')
    mkdirSync(join(root, 'diffbro-backup-folder'))
    const listed = backupsIn(root)
    expect(listed.map((backup) => backup.at)).toEqual([NOON + 2 * HOUR, NOON + HOUR, NOON])
    expect(listed[0]).toEqual({
      name: backupName(NOON + 2 * HOUR),
      at: NOON + 2 * HOUR,
      bytes: statSync(join(root, backupName(NOON + 2 * HOUR))).size
    })
  })

  // A scheduled backup is eventually taken after the corruption it guards
  // against; with one slot that overwrite is the feature failing.
  it('keeps five generations, drops the oldest, and leaves other files alone', () => {
    expect(KEEP_GENERATIONS).toBe(5)
    writeFileSync(join(root, 'notes.txt'), 'not ours')
    for (let hour = 0; hour < 7; hour += 1) {
      takeBackup(root, { vault: VAULT, snippets: SNIPPETS, at: NOON + hour * HOUR })
    }
    expect(namesIn(root)).toEqual([
      ...[2, 3, 4, 5, 6].map((hour) => backupName(NOON + hour * HOUR)),
      'notes.txt'
    ])
    expect(rotate(root, 2)).toBe(3)
    expect(backupsIn(root)).toHaveLength(2)
    expect(rotate(root, 0)).toBe(2)
    expect(rotate(root, -4)).toBe(0)
    expect(namesIn(root)).toEqual(['notes.txt'])
  })

  it('prunes what is older than an age, to the millisecond, and says what it freed', () => {
    const old = backupName(NOON - 8 * DAY)
    const edge = backupName(NOON - 7 * DAY)
    for (const name of [old, edge, backupName(NOON - DAY)])
      writeFileSync(join(root, name), 'x'.repeat(10))
    writeFileSync(join(root, 'diffbro-backup-old.json'), 'not ours')
    expect(pruneOlderThan(root, 7, NOON)).toEqual({ removed: 1, freed: 10 })
    expect(namesIn(root)).toEqual(
      [edge, backupName(NOON - DAY), 'diffbro-backup-old.json'].toSorted()
    )
    expect(pruneOlderThan(root, 7, NOON + 1000)).toEqual({ removed: 1, freed: 10 })
  })

  it('prunes nothing for an age that is no positive number', () => {
    writeFileSync(join(root, backupName(NOON - 100 * DAY)), 'x')
    for (const days of [0, -1, Number.NaN, Infinity, 'seven', null, undefined]) {
      expect(pruneOlderThan(root, days, NOON)).toEqual({ removed: 0, freed: 0 })
    }
    expect(namesIn(root)).toHaveLength(1)
  })
})

const storeFile = (name: string): string => join(root, `${name}.json`)
const keep = (name: string, store: unknown): void => {
  writeFileSync(storeFile(name), JSON.stringify(store))
}

describe('the app taking and restoring backups', () => {
  beforeEach(() => {
    keep('vault', VAULT)
    keep('snippets', SNIPPETS)
    launchApp(root)
  })

  it('keeps its backups in a folder of the data directory', () => {
    expect(backupDirectory()).toBe(join(root, 'backups'))
  })

  it('takes none when the setting is off, or when there is nothing to back up', () => {
    launchApp(root, { autoBackup: false })
    expect(backupIfDue(NOON)).toEqual({ kind: 'skipped', why: 'off' })
    rmSync(storeFile('vault'))
    writeFileSync(storeFile('snippets'), 'not json')
    launchApp(root)
    expect(backupIfDue(NOON + 100 * DAY)).toEqual({ kind: 'skipped', why: 'nothing-to-back-up' })
    expect(existsSync(join(root, 'backups'))).toBe(false)
  })

  it('takes one on a save, then none until the window has elapsed', () => {
    const start = NOON + 200 * DAY
    launchApp(root, { autoBackupHours: 2 })
    expect(backupIfDue(start)).toEqual({ kind: 'written', name: backupName(start) })
    expect(backupIfDue(start + 2 * HOUR - 1)).toEqual({ kind: 'skipped', why: 'not-due' })
    expect(backupIfDue(start + 2 * HOUR)).toEqual({
      kind: 'written',
      name: backupName(start + 2 * HOUR)
    })
    expect(namesIn(join(root, 'backups'))).toHaveLength(2)
  })

  it('takes one from either store alone, and uses six hours with no setting', () => {
    const start = NOON + 300 * DAY
    rmSync(storeFile('vault'))
    expect(backupIfDue(start)).toEqual({ kind: 'written', name: backupName(start) })
    expect(backupIfDue(start + 6 * HOUR - 1)).toEqual({ kind: 'skipped', why: 'not-due' })
    expect(openBackup(join(root, 'backups'), backupName(start))).toEqual({
      kind: 'read',
      vault: { entries: [] },
      snippets: SNIPPETS
    })
  })

  it('lists what is in its folder', async () => {
    takeBackup(join(root, 'backups'), { vault: VAULT, snippets: SNIPPETS, at: NOON })
    expect((await listedBackups()).map((backup) => backup.name)).toEqual([backupName(NOON)])
  })

  // The renderer names an age the app offers, never a number of its own or a file.
  it('prunes only by an age it offers', async () => {
    const directory = join(root, 'backups')
    mkdirSync(directory)
    writeFileSync(join(directory, backupName(Date.now() - 20 * DAY)), 'x'.repeat(10))
    writeFileSync(join(directory, backupName(Date.now() - 10 * DAY)), 'x'.repeat(10))
    for (const days of [1, 0, 30, -7, '7', null, undefined, [7], 7.5]) {
      expect(await pruneBackups(days)).toEqual({ kind: 'refused', code: 'bad-request' })
    }
    expect(namesIn(directory)).toHaveLength(2)
    expect(await pruneBackups(14)).toEqual({ kind: 'pruned', removed: 1, freed: 10 })
    expect(await pruneBackups(7)).toEqual({ kind: 'pruned', removed: 1, freed: 10 })
  })

  it('restores nothing for a name that is not text or not a backup of its own', async () => {
    writeFileSync(join(root, 'evil.json'), JSON.stringify(backupPayload(VAULT, SNIPPETS, NOON)))
    for (const name of [42, null, undefined, { name: 'x' }]) {
      expect(await restoreBackup(name)).toEqual({ kind: 'refused', code: 'bad-request' })
    }
    for (const name of ['../evil.json', '/etc/passwd', 'evil.json', `../${backupName(NOON)}`]) {
      expect(await restoreBackup(name)).toEqual({ kind: 'refused', code: 'not-a-backup' })
    }
    expect(await restoreBackup(backupName(NOON))).toEqual({ kind: 'refused', code: 'unreadable' })
    expect(JSON.parse(readFileSync(storeFile('vault'), 'utf8'))).toEqual(VAULT)
  })

  // Both stores are written from one backup, so a restore is never one of each.
  it('restores both stores from one backup, and says how much came back', async () => {
    takeBackup(join(root, 'backups'), { vault: VAULT, snippets: SNIPPETS, at: NOON })
    keep('vault', { entries: [] })
    keep('snippets', { tags: {}, entries: [] })
    expect(await restoreBackup(backupName(NOON))).toEqual({
      kind: 'restored',
      diffs: 1,
      snippets: 1
    })
    expect(JSON.parse(readFileSync(storeFile('vault'), 'utf8'))).toEqual({ entries: [KEPT] })
    expect(JSON.parse(readFileSync(storeFile('snippets'), 'utf8'))).toEqual(SNIPPETS)
  })
})

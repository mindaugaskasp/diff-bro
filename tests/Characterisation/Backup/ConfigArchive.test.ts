import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GOLDEN_ARCHIVE, GOLDEN_BUNDLE, GOLDEN_PASSPHRASE } from './goldenArchive'
import {
  BACKUP_ENTRY,
  CONFIG_FORMAT,
  blobOf,
  checkDestination,
  envelopeOf,
  openConfig,
  sealConfig,
  zipBackup
} from './subject'

const BUNDLE = {
  identity: { priv: { sign: 'x', box: 'y' }, pub: { fingerprint: 'abc' } },
  trusted: [{ fingerprint: 'def', label: 'Alice' }],
  snippets: { snippets: [{ name: 'q', content: 'SELECT 1', tags: ['sql'] }], tags: {} },
  settings: { theme: 'light' }
}
const NOT_AN_ARCHIVE = { kind: 'refused', code: 'not-a-config-file' }
const WRONG_PASSPHRASE = { kind: 'refused', code: 'wrong-passphrase' }

// One base64 character changed, so the bytes under it differ.
function flipFirst(text: unknown): string {
  const base64 = String(text)
  return (base64.startsWith('A') ? 'B' : 'A') + base64.slice(1)
}

let sealed = ''

beforeEach(async () => {
  sealed ||= await sealConfig(BUNDLE, 'right horse')
})

describe('opening a configuration archive', () => {
  it('refuses what is not an archive at all', async () => {
    for (const blob of [
      '',
      'not base64 json',
      blobOf('text'),
      blobOf(null),
      blobOf([]),
      blobOf({})
    ]) {
      expect(await openConfig(blob, 'pw')).toEqual(NOT_AN_ARCHIVE)
    }
  })

  it('refuses another format, and an envelope missing any of its parts', async () => {
    const envelope = envelopeOf(sealed)
    expect(
      await openConfig(blobOf({ ...envelope, format: 'diffbro-config/2' }), 'right horse')
    ).toEqual(NOT_AN_ARCHIVE)
    for (const part of ['salt', 'iv', 'tag', 'ciphertext', 'kdf']) {
      const rest = Object.fromEntries(Object.entries(envelope).filter(([name]) => name !== part))
      expect(await openConfig(blobOf(rest), 'right horse')).toEqual(NOT_AN_ARCHIVE)
      expect(await openConfig(blobOf({ ...envelope, [part]: 42 }), 'right horse')).toEqual(
        NOT_AN_ARCHIVE
      )
    }
  })

  // A hostile archive must not choose how much memory deriving its key takes.
  it('refuses key-derivation costs outside the bounds, before deriving anything', async () => {
    const envelope = envelopeOf(sealed)
    for (const kdf of [
      { N: 2 ** 21, r: 8, p: 1 },
      { N: 1000, r: 8, p: 1 },
      { N: 2 ** 17, r: 64, p: 1 },
      { N: 2 ** 17, r: 8, p: 9 }
    ]) {
      expect(await openConfig(blobOf({ ...envelope, kdf }), 'right horse')).toEqual(NOT_AN_ARCHIVE)
    }
  })

  it('refuses the wrong passphrase', async () => {
    expect(await openConfig(sealed, 'wrong horse')).toEqual(WRONG_PASSPHRASE)
    expect(await openConfig(sealed, '')).toEqual(WRONG_PASSPHRASE)
  })

  it('refuses a tampered ciphertext, tag, nonce or salt', async () => {
    const envelope = envelopeOf(sealed)
    for (const part of ['ciphertext', 'tag', 'iv', 'salt']) {
      const tampered = blobOf({ ...envelope, [part]: flipFirst(envelope[part]) })
      expect(await openConfig(tampered, 'right horse')).toEqual(WRONG_PASSPHRASE)
    }
  })

  it('refuses a truncated ciphertext and a short tag', async () => {
    const envelope = envelopeOf(sealed)
    const cut = String(envelope['ciphertext']).slice(0, 16)
    expect(await openConfig(blobOf({ ...envelope, ciphertext: cut }), 'right horse')).toEqual(
      WRONG_PASSPHRASE
    )
    expect(await openConfig(blobOf({ ...envelope, tag: 'AAAA' }), 'right horse')).toEqual(
      WRONG_PASSPHRASE
    )
  })

  it('opens what it sealed, whole', async () => {
    expect(await openConfig(sealed, 'right horse')).toEqual({ kind: 'opened', bundle: BUNDLE })
  })

  it('still opens an archive written by the release the conversion started from', async () => {
    expect(await openConfig(GOLDEN_ARCHIVE, GOLDEN_PASSPHRASE)).toEqual({
      kind: 'opened',
      bundle: GOLDEN_BUNDLE
    })
  })
})

describe('sealing a configuration archive', () => {
  it('writes the versioned format, the pinned cost and fresh randomness each time', async () => {
    const first = envelopeOf(sealed)
    const second = envelopeOf(await sealConfig(BUNDLE, 'right horse'))
    expect(CONFIG_FORMAT).toBe('diffbro-config/1')
    expect(Object.keys(first).toSorted()).toEqual([
      'ciphertext',
      'format',
      'iv',
      'kdf',
      'salt',
      'tag'
    ])
    expect(first['format']).toBe(CONFIG_FORMAT)
    expect(first['kdf']).toEqual({ N: 2 ** 17, r: 8, p: 1 })
    expect(Buffer.from(String(first['salt']), 'base64')).toHaveLength(16)
    expect(Buffer.from(String(first['iv']), 'base64')).toHaveLength(12)
    expect(Buffer.from(String(first['tag']), 'base64')).toHaveLength(16)
    expect(second['salt']).not.toBe(first['salt'])
    expect(second['iv']).not.toBe(first['iv'])
    expect(second['ciphertext']).not.toBe(first['ciphertext'])
  })

  it('never writes the bundle in the clear', () => {
    expect(Buffer.from(sealed, 'base64').toString('utf8')).not.toContain('SELECT 1')
    expect(
      Buffer.from(String(envelopeOf(sealed)['ciphertext']), 'base64').toString('utf8')
    ).not.toContain('Alice')
  })
})

describe('where a backup may be written', () => {
  let root = ''
  let appDirectory = ''

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'diffbro-zip-test-'))
    appDirectory = join(root, 'data')
    mkdirSync(appDirectory)
  })

  afterEach(() => {
    rmSync(root, { force: true, recursive: true })
  })

  it('is refused with no path, and with what is not a path', () => {
    for (const target of ['', '   ', null, undefined, 42]) {
      expect(checkDestination(target, appDirectory)).toBe('backup needs a path to write to.')
    }
  })

  it('is refused inside the data directory, at any depth', () => {
    const inside = 'That path is inside Diff Bro’s own data directory — pick somewhere else.'
    expect(checkDestination(join(appDirectory, 'out.zip'), appDirectory)).toBe(inside)
    expect(checkDestination(join(appDirectory, 'a', 'b', 'out.zip'), appDirectory)).toBe(inside)
    expect(checkDestination(appDirectory, appDirectory)).toBe(inside)
    expect(checkDestination(join(appDirectory, '..', 'data', 'out.zip'), appDirectory)).toBe(inside)
  })

  it('is not mistaken for inside by a sibling that shares the name as a prefix', () => {
    mkdirSync(join(root, 'data-other'))
    expect(checkDestination(join(root, 'data-other', 'out.zip'), appDirectory)).toBeNull()
  })

  it('is refused over a directory or an existing file, and never overwrites', () => {
    mkdirSync(join(root, 'folder'))
    writeFileSync(join(root, 'taken.zip'), 'mine')
    expect(checkDestination(join(root, 'folder'), appDirectory)).toBe(
      'That path is a directory — name the file to write.'
    )
    expect(checkDestination(join(root, 'taken.zip'), appDirectory)).toBe(
      'That file already exists.'
    )
    expect(zipBackup(join(root, 'taken.zip'), 'SEALED', appDirectory)).toEqual({
      kind: 'refused',
      reason: 'That file already exists.'
    })
    expect(readFileSync(join(root, 'taken.zip'), 'utf8')).toBe('mine')
  })

  it('is refused under a folder that does not exist, which is never made, or is a file', () => {
    writeFileSync(join(root, 'file'), 'x')
    expect(checkDestination(join(root, 'missing', 'out.zip'), appDirectory)).toBe(
      `The folder ${join(root, 'missing')} does not exist.`
    )
    expect(existsSync(join(root, 'missing'))).toBe(false)
    expect(checkDestination(join(root, 'file', 'out.zip'), appDirectory)).toBe(
      `${join(root, 'file')} is not a folder.`
    )
  })

  it('is a new file in a folder that exists, written as a zip of the one sealed entry', () => {
    const target = join(root, 'out.zip')
    expect(checkDestination(target, appDirectory)).toBeNull()
    expect(zipBackup(target, 'SEALED'.repeat(2000), appDirectory)).toEqual({
      kind: 'written',
      path: target
    })
    const entries = unzipSync(readFileSync(target))
    expect(BACKUP_ENTRY).toBe('diffbro-backup.diffbroconf')
    expect(Object.keys(entries)).toEqual([BACKUP_ENTRY])
    expect(Buffer.from(entries[BACKUP_ENTRY] ?? []).toString('utf8')).toBe('SEALED'.repeat(2000))
    expect(readFileSync(target).length).toBeLessThan(1000)
  })
})

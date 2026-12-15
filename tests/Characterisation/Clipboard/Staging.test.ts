import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STAGE_TTL_MS, launchApp, quitApp, stageFile, sweepStage } from './subject'

// Windows has no POSIX mode bits, and planting a directory symlink there needs
// a privilege the runner may not have.
const posixOnly = it.skipIf(process.platform === 'win32')

const PREFIX = 'diffbro-clipboard-'
const MEBIBYTE = 1024 * 1024

let stageRoot = ''

const stageDirs = (): string[] => readdirSync(stageRoot).filter((name) => name.startsWith(PREFIX))
const stageDir = (): string => join(stageRoot, stageDirs()[0] ?? 'none')

async function pathStaged(name: unknown, bytes: unknown): Promise<string> {
  const staged = await stageFile(name, bytes)
  if (staged.kind !== 'staged') throw new Error(`not staged: ${staged.code}`)
  return staged.path
}

async function relaunch(): Promise<void> {
  launchApp(stageRoot)
  await sweepStage()
}

beforeEach(async () => {
  stageRoot = mkdtempSync(join(tmpdir(), 'diffbro-stage-test-'))
  await relaunch()
})

afterEach(async () => {
  await quitApp()
  rmSync(stageRoot, { force: true, recursive: true })
})

describe('staging a file for the clipboard', () => {
  it('refuses empty content and stages no zero-byte file', async () => {
    expect(await stageFile('a.json', '')).toEqual({ kind: 'refused', code: 'empty' })
    expect(await stageFile('a.json', Buffer.alloc(0))).toEqual({ kind: 'refused', code: 'empty' })
    expect(await stageFile('a.json', undefined)).toEqual({ kind: 'refused', code: 'empty' })
    expect(stageDirs()).toEqual([])
  })

  it('refuses content past 64 MiB, and takes exactly that much', async () => {
    expect(await stageFile('a.bin', Buffer.alloc(64 * MEBIBYTE + 1))).toEqual({
      kind: 'refused',
      code: 'too-large'
    })
    expect(stageDirs()).toEqual([])
    expect((await stageFile('a.bin', Buffer.alloc(64 * MEBIBYTE))).kind).toBe('staged')
  })

  it('stages under a name made safe, never the one it was given', async () => {
    const path = await pathStaged('../../escape.command', 'x')
    expect(path.startsWith(`${stageDir()}/`) || path.startsWith(`${stageDir()}\\`)).toBe(true)
    expect(path.endsWith('escape.command.txt')).toBe(true)
  })

  posixOnly('never adopts a directory it did not create', async () => {
    const squatted = join(stageRoot, 'diffbro-clipboard')
    const victim = mkdtempSync(join(stageRoot, 'victim-'))
    symlinkSync(victim, squatted)
    const path = await pathStaged('a.json', 'x')
    expect(path.startsWith(`${squatted}/`)).toBe(false)
    expect(path.startsWith(`${victim}/`)).toBe(false)
    expect(readdirSync(victim)).toEqual([])
  })

  posixOnly('keeps the directory, each slot and the file to their owner', async () => {
    const path = await pathStaged('a.json', 'x')
    expect(statSync(stageDir()).mode & 0o777).toBe(0o700)
    expect(statSync(dirname(path)).mode & 0o777).toBe(0o700)
    expect(statSync(path).mode & 0o777).toBe(0o600)
  })

  it('writes the bytes, as text or as bytes, and answers with the path', async () => {
    expect(readFileSync(await pathStaged('a.json', '{"a":1}'), 'utf8')).toBe('{"a":1}')
    const bytes = new Uint8Array([0, 255, 10, 13])
    expect(readFileSync(await pathStaged('b.bin', bytes)).equals(Buffer.from(bytes))).toBe(true)
  })

  it('gives each copy its own slot in one directory, so equal names never collide', async () => {
    const first = await pathStaged('same.json', 'one')
    const second = await pathStaged('same.json', 'two')
    expect(first).not.toBe(second)
    expect(stageDirs()).toHaveLength(1)
    expect(readdirSync(stageDir())).toHaveLength(2)
    expect(readFileSync(first, 'utf8')).toBe('one')
  })

  it('makes a new directory when its own was removed under it', async () => {
    await pathStaged('a.json', 'x')
    rmSync(stageDir(), { force: true, recursive: true })
    expect(readFileSync(await pathStaged('b.json', 'y'), 'utf8')).toBe('y')
    expect(stageDirs()).toHaveLength(1)
  })
})

async function ageSlot(path: string, age: number): Promise<void> {
  const past = new Date(Date.now() - age)
  await utimes(dirname(path), past, past)
}

describe('how long a staged file lives', () => {
  it('is thirty minutes', () => {
    expect(STAGE_TTL_MS).toBe(30 * 60 * 1000)
  })

  it('prunes a slot older than that when the next file is staged', async () => {
    await ageSlot(await pathStaged('old.json', 'x'), STAGE_TTL_MS + 60_000)
    const fresh = await pathStaged('new.json', 'y')
    expect(readdirSync(stageDir())).toEqual([dirname(fresh).split(/[\\/]/).at(-1)])
  })

  it('keeps a slot still inside it', async () => {
    await ageSlot(await pathStaged('recent.json', 'x'), STAGE_TTL_MS - 60_000)
    await pathStaged('new.json', 'y')
    expect(readdirSync(stageDir())).toHaveLength(2)
  })
})

describe('sweeping the staged files', () => {
  it('removes everything staged, plaintext included', async () => {
    const path = await pathStaged('secret.txt', 'an api key')
    await sweepStage()
    expect(() => statSync(path)).toThrow()
    expect(stageDirs()).toEqual([])
  })

  posixOnly('unlinks a symlink at a staging path and leaves its target alone', async () => {
    const victim = mkdtempSync(join(stageRoot, 'victim-'))
    writeFileSync(join(victim, 'keep.txt'), 'not ours')
    symlinkSync(victim, join(stageRoot, `${PREFIX}planted`))
    await sweepStage()
    expect(readdirSync(victim)).toEqual(['keep.txt'])
    expect(stageDirs()).toEqual([])
  })

  it('touches nothing that does not carry its prefix', async () => {
    writeFileSync(join(stageRoot, 'not-ours.txt'), 'keep me')
    mkdtempSync(join(stageRoot, 'clipboard-'))
    await pathStaged('a.json', 'x')
    await sweepStage()
    expect(readdirSync(stageRoot).filter((name) => !name.startsWith('clipboard-'))).toEqual([
      'not-ours.txt'
    ])
  })

  it('removes a stray file that carries the prefix', async () => {
    writeFileSync(join(stageRoot, `${PREFIX}file`), 'x')
    await sweepStage()
    expect(stageDirs()).toEqual([])
  })

  it('can run twice, and with no temp directory to read', async () => {
    await expect(sweepStage()).resolves.toBeUndefined()
    await expect(sweepStage()).resolves.toBeUndefined()
    launchApp(join(stageRoot, 'missing'))
    await expect(sweepStage()).resolves.toBeUndefined()
  })

  it('stages into a new directory after a sweep', async () => {
    await pathStaged('a.json', 'x')
    const before = stageDir()
    await sweepStage()
    await pathStaged('b.json', 'y')
    expect(stageDir()).not.toBe(before)
  })

  // A crash skips the quit sweep, so a launch has to reach what a run before it left.
  it('runs on launch, over a directory a previous run left behind', async () => {
    const orphan = mkdtempSync(join(stageRoot, PREFIX))
    writeFileSync(join(orphan, 'leftover.txt'), 'plaintext')
    launchApp(stageRoot)
    await vi.waitFor(() => {
      expect(stageDirs()).toEqual([])
    })
  })

  it('runs on quit', async () => {
    await pathStaged('secret.txt', 'an api key')
    await quitApp()
    await vi.waitFor(() => {
      expect(stageDirs()).toEqual([])
    })
  })
})

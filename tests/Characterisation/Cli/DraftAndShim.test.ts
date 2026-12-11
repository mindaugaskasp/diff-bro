import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  SHIM_NAME,
  discardDraft,
  installShim,
  isOnPath,
  removeShim,
  shimScript,
  shimStatus,
  shimTarget,
  stageDraft,
  sweepDrafts,
  takeDraft
} from './ioSubject'

const posixOnly = it.skipIf(process.platform === 'win32')
const windowsOnly = it.runIf(process.platform === 'win32')

const DRAFT = { name: 'Rūta', language: 'sql', content: 'SELECT 1 — 日本語 🙂\n', tags: ['cli'] }
const MINUTE = 60_000

let root = ''
let savedTmpdir: string | undefined

beforeEach(() => {
  savedTmpdir = process.env['TMPDIR']
  root = mkdtempSync(join(tmpdir(), 'diffbro-cli-test-'))
  process.env['TMPDIR'] = root
})

afterEach(() => {
  if (savedTmpdir === undefined) delete process.env['TMPDIR']
  else process.env['TMPDIR'] = savedTmpdir
  rmSync(root, { force: true, recursive: true })
})

describe('a draft on its way to the running app', () => {
  // The path arrives from another process: only our own staging shape is opened.
  it('is not taken from a path that is not one of ours, and that file is left alone', () => {
    const foreign = join(root, 'elsewhere', 'draft.json')
    mkdirSync(dirname(foreign))
    writeFileSync(foreign, JSON.stringify(DRAFT))
    const renamed = join(mkdtempSync(join(root, 'diffbro-draft-')), 'other.json')
    writeFileSync(renamed, JSON.stringify(DRAFT))
    // Every hostile path sits under the test's own root: a guard that failed
    // open would remove the directory it names.
    const lookalike = join(root, 'diffbro-draft', 'draft.json')
    mkdirSync(dirname(lookalike))
    writeFileSync(lookalike, JSON.stringify(DRAFT))
    for (const path of [foreign, renamed, lookalike, null, undefined, 42]) {
      expect(takeDraft(path)).toBeNull()
      discardDraft(path)
    }
    expect(existsSync(foreign)).toBe(true)
    expect(existsSync(renamed)).toBe(true)
    expect(existsSync(lookalike)).toBe(true)
  })

  it('is not taken when the file is missing, corrupt or not a draft, and the file still goes', () => {
    const missing = join(root, 'diffbro-draft-gone', 'draft.json')
    expect(takeDraft(missing)).toBeNull()
    for (const text of [
      'not json',
      'null',
      '{}',
      JSON.stringify({ ...DRAFT, tags: 'cli' }),
      JSON.stringify({ ...DRAFT, content: 7 }),
      JSON.stringify({ ...DRAFT, name: 7 }),
      JSON.stringify({ ...DRAFT, language: null })
    ]) {
      const path = stageDraft({})
      writeFileSync(path, text)
      expect(takeDraft(path)).toBeNull()
      expect(existsSync(dirname(path))).toBe(false)
    }
  })

  it('is not read at all past eight mebibytes', () => {
    const path = stageDraft({})
    writeFileSync(path, JSON.stringify({ ...DRAFT, content: 'x'.repeat(8 * 1024 * 1024) }))
    expect(takeDraft(path)).toBeNull()
    expect(existsSync(path)).toBe(false)
  })

  it('is staged under a short path, in a directory of its own', () => {
    const path = stageDraft(DRAFT)
    expect(path.startsWith(join(root, 'diffbro-draft-'))).toBe(true)
    expect(path.endsWith(join('x', 'draft.json').slice(1))).toBe(true)
    expect(stageDraft(DRAFT)).not.toBe(path)
  })

  posixOnly('is readable only by its owner', () => {
    const path = stageDraft(DRAFT)
    expect(statSync(path).mode & 0o777).toBe(0o600)
    expect(statSync(dirname(path)).mode & 0o777).toBe(0o700)
  })

  it('is taken once, whole, and its file goes with it', () => {
    const path = stageDraft(DRAFT)
    expect(takeDraft(path)).toEqual(DRAFT)
    expect(existsSync(dirname(path))).toBe(false)
    expect(takeDraft(path)).toBeNull()
  })

  it('is removed when the hand-off never happened', () => {
    const path = stageDraft(DRAFT)
    discardDraft(path)
    expect(readdirSync(root)).toEqual([])
    discardDraft(path)
  })

  // A crash leaves a body in the temp directory; a running CLI has a fresh one.
  it('is swept on launch only once it is ten minutes old', () => {
    const fresh = stageDraft(DRAFT)
    const old = stageDraft(DRAFT)
    const bystander = join(root, 'not-ours')
    mkdirSync(bystander)
    const now = Date.now()
    const stale = new Date(now - 11 * MINUTE)
    utimesSync(dirname(old), stale, stale)
    utimesSync(bystander, stale, stale)
    sweepDrafts(now)
    expect(existsSync(fresh)).toBe(true)
    expect(existsSync(dirname(old))).toBe(false)
    expect(existsSync(bystander)).toBe(true)
    sweepDrafts(now + 10 * MINUTE - 1000)
    expect(existsSync(fresh)).toBe(true)
    sweepDrafts(now + 11 * MINUTE)
    expect(existsSync(fresh)).toBe(false)
  })
})

describe('the shim that puts diffbro on PATH', () => {
  const appPath = '/Applications/Diff Bro.app/Contents/MacOS/Diff Bro'
  const where = (given: Record<string, unknown> = {}): Parameters<typeof installShim>[0] => ({
    home: root,
    platform: 'linux',
    exePath: appPath,
    ...given
  })

  it("goes in the user's own bin directory, with the target platform's separators", () => {
    expect(SHIM_NAME).toBe('diffbro')
    expect(shimTarget({ home: '/home/m', platform: 'linux' })).toBe('/home/m/.local/bin/diffbro')
    expect(shimTarget({ home: '/Users/m', platform: 'darwin' })).toBe('/Users/m/.local/bin/diffbro')
    expect(shimTarget({ home: String.raw`C:\Users\m`, platform: 'win32' })).toBe(
      String.raw`C:\Users\m\AppData\Local\DiffBro\bin\diffbro.cmd`
    )
    expect(
      shimTarget({
        home: String.raw`C:\Users\m`,
        platform: 'win32',
        localAppFolder: String.raw`D:\Local`
      })
    ).toBe(String.raw`D:\Local\DiffBro\bin\diffbro.cmd`)
  })

  // The app path is written into a script: it must stay one literal word.
  it.each([
    [
      String.raw`/Apps/it's "here" $(rm -rf ~)/Diff Bro`,
      String.raw`exec '/Apps/it'\''s "here" $(rm -rf ~)/Diff Bro' "$@"`
    ],
    ['/Apps/`id`;x && y/Diff Bro', 'exec \'/Apps/`id`;x && y/Diff Bro\' "$@"'],
    [appPath, `exec '${appPath}' "$@"`]
  ])('quotes an app path %j so nothing in it runs', (exePath, line) => {
    expect(shimScript(exePath, 'linux')).toBe(`#!/bin/sh\n# diff-bro cli shim\n${line}\n`)
  })

  // Unpackaged, the binary is Electron: without the entry a bare verb is read
  // as the app to launch.
  it('carries the app directory for an unpackaged run, quoted the same way', () => {
    expect(shimScript('/e/electron', 'linux', "/repo/it's")).toBe(
      String.raw`#!/bin/sh` +
        '\n# diff-bro cli shim\n' +
        String.raw`exec '/e/electron' '/repo/it'\''s' "$@"` +
        '\n'
    )
    expect(shimScript(String.raw`C:\e\electron.exe`, 'win32', String.raw`C:\repo`)).toBe(
      '@echo off\r\nrem diff-bro cli shim\r\nstart "" "C:\\e\\electron.exe" "C:\\repo" %*\r\n'
    )
    expect(shimScript(String.raw`C:\Diff Bro.exe`, 'win32')).toBe(
      '@echo off\r\nrem diff-bro cli shim\r\nstart "" "C:\\Diff Bro.exe" %*\r\n'
    )
  })

  it('is on PATH only when its own directory is listed', () => {
    const target = '/home/m/.local/bin/diffbro'
    expect(isOnPath(target, ['/usr/bin', '/home/m/.local/bin'].join(delimiter))).toBe(true)
    expect(isOnPath(target, ['/usr/bin', '/home/m/.local'].join(delimiter))).toBe(false)
    expect(isOnPath(target, ['/home/m/.local/bin/diffbro', ''].join(delimiter))).toBe(false)
    expect(isOnPath(target, '')).toBe(false)
  })

  // An unrelated diffbro on PATH is the user's, not ours to replace or remove.
  it('never replaces or removes a file it did not write', () => {
    const target = shimTarget(where())
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, '#!/bin/sh\necho mine\n')
    expect(installShim(where())).toEqual({
      kind: 'refused',
      target,
      reason: 'A different diffbro exists there.'
    })
    expect(removeShim(where())).toEqual({
      kind: 'refused',
      reason: 'A different diffbro exists there.'
    })
    expect(readFileSync(target, 'utf8')).toBe('#!/bin/sh\necho mine\n')
    expect(shimStatus(where())).toMatchObject({ isInstalled: false, isStale: false })
  })

  it('answers a failure when the directory cannot be made', () => {
    writeFileSync(join(root, '.local'), 'a file')
    expect(installShim(where())).toMatchObject({ kind: 'refused', target: shimTarget(where()) })
  })

  it('is not installed before, and is after, written as the script and made executable', () => {
    const target = shimTarget(where())
    expect(shimStatus(where())).toEqual({
      isInstalled: false,
      target,
      isOnPath: false,
      isStale: false
    })
    expect(installShim(where())).toEqual({ kind: 'installed', target })
    expect(readFileSync(target, 'utf8')).toBe(shimScript(appPath, 'linux'))
    if (process.platform !== 'win32') expect(statSync(target).mode & 0o111).toBe(0o111)
    expect(shimStatus(where())).toEqual({
      isInstalled: true,
      target,
      isOnPath: false,
      isStale: false
    })
  })

  it('rewrites its own shim on reinstall, and removes it, twice without complaint', () => {
    installShim(where())
    expect(installShim(where({ exePath: '/elsewhere/Diff Bro' }))).toMatchObject({
      kind: 'installed'
    })
    expect(readFileSync(shimTarget(where()), 'utf8')).toContain("exec '/elsewhere/Diff Bro'")
    expect(removeShim(where())).toEqual({ kind: 'removed' })
    expect(existsSync(shimTarget(where()))).toBe(false)
    expect(removeShim(where())).toEqual({ kind: 'removed' })
  })

  // A shim is written only on install, so a fixed generator does nothing for
  // one already on disk.
  it('is stale when it no longer says what would be written now', () => {
    installShim(where())
    expect(shimStatus(where({ entryPath: '/repo' })).isStale).toBe(true)
    expect(shimStatus(where({ exePath: '/moved/Diff Bro' })).isStale).toBe(true)
    expect(shimStatus(where()).isStale).toBe(false)
    expect(shimStatus({ home: root, platform: 'linux' }).isStale).toBe(false)
  })

  // A Windows target on a POSIX host is one file with backslashes in its name.
  windowsOnly('writes a .cmd for Windows, where there is no exec bit to set', () => {
    const windows = where({
      platform: 'win32',
      localAppFolder: join(root, 'Local'),
      exePath: String.raw`C:\Diff Bro.exe`
    })
    expect(installShim(windows)).toMatchObject({ kind: 'installed' })
    expect(readFileSync(shimTarget(windows), 'utf8')).toBe(
      shimScript(String.raw`C:\Diff Bro.exe`, 'win32')
    )
    expect(shimStatus(windows)).toMatchObject({ isInstalled: true, isStale: false })
  })
})

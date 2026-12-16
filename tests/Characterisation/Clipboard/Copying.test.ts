import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  canCopyAsFile,
  copyAsFile,
  copyPath,
  copyText,
  launchApp,
  pasteboard,
  pathsFromUriList,
  powershell,
  quitApp,
  readText,
  sweepStage
} from './subject'

const MEBIBYTE = 1024 * 1024
const HOSTILE = String.raw`C:\Users\me\c-ab12\report.md" ; Remove-Item C:\ `

let stageRoot = ''

async function launchedOn(platform: string): Promise<void> {
  launchApp(stageRoot, platform)
  await sweepStage()
}

const stagedNames = (): string[] =>
  readdirSync(stageRoot, { recursive: true, encoding: 'utf8' }).filter((name) =>
    /\.[a-z]+$/.test(name)
  )

beforeEach(() => {
  stageRoot = mkdtempSync(join(tmpdir(), 'diffbro-copy-test-'))
})

afterEach(async () => {
  await quitApp()
  rmSync(stageRoot, { force: true, recursive: true })
})

describe('copying text', () => {
  beforeEach(() => launchedOn('linux'))

  it('refuses what is not text and leaves the pasteboard alone', async () => {
    pasteboard.putText('kept')
    for (const request of [42, null, undefined, { text: 'x' }, ['x']]) {
      expect(await copyText(request)).toBe('refused')
    }
    expect(pasteboard.text()).toBe('kept')
  })

  it('refuses text past 10 MiB, counted in bytes', async () => {
    pasteboard.putText('kept')
    expect(await copyText('a'.repeat(10 * MEBIBYTE + 1))).toBe('refused')
    expect(await copyText('é'.repeat(5 * MEBIBYTE + 1))).toBe('refused')
    expect(pasteboard.text()).toBe('kept')
  })

  it('writes text, the empty string and exactly 10 MiB', async () => {
    expect(await copyText('hello')).toBe('copied')
    expect(pasteboard.text()).toBe('hello')
    expect(await copyText('')).toBe('copied')
    expect(pasteboard.text()).toBe('')
    expect(await copyText('a'.repeat(10 * MEBIBYTE))).toBe('copied')
  })

  it('reads the pasteboard back, cut at 10 MiB of characters', async () => {
    pasteboard.putText('on the clipboard')
    expect(await readText()).toBe('on the clipboard')
    pasteboard.putText('a'.repeat(10 * MEBIBYTE + 5))
    expect(await readText()).toHaveLength(10 * MEBIBYTE)
  })
})

describe('putting a staged path on the pasteboard', () => {
  it('refuses on a platform with no file flavour, and writes nothing', async () => {
    await launchedOn('aix')
    expect(await copyPath('/tmp/c-ab12/report.md')).toEqual({
      kind: 'refused',
      code: 'unsupported'
    })
    expect(pasteboard.clears()).toBe(0)
    expect(pasteboard.flavours()).toEqual([])
  })

  it('clears the pasteboard, then writes each flavour, on macOS and on Linux', async () => {
    await launchedOn('darwin')
    expect(await copyPath('/tmp/c-ab12/report.md')).toEqual({ kind: 'copied' })
    expect(pasteboard.clears()).toBe(1)
    expect(pasteboard.flavours().map((flavour) => flavour.format)).toEqual([
      'NSFilenamesPboardType',
      'public.file-url'
    ])
    await launchedOn('linux')
    expect(await copyPath('/tmp/c-ab12/report.md')).toEqual({ kind: 'copied' })
    expect(pasteboard.flavours().map((flavour) => flavour.format)).toEqual([
      'text/uri-list',
      'x-special/gnome-copied-files'
    ])
    expect(powershell.runs()).toEqual([])
  })
})

describe('putting a staged path on the pasteboard on Windows', () => {
  beforeEach(() => launchedOn('win32'))

  // Hard rule 7: the path reaches the subprocess through the environment only.
  it('passes the path in the environment and never on the command line', async () => {
    expect(await copyPath(HOSTILE)).toEqual({ kind: 'copied' })
    const [run] = powershell.runs()
    expect(powershell.runs()).toHaveLength(1)
    expect(run?.env['DIFFBRO_CLIP_PATH']).toBe(HOSTILE)
    expect(run?.args.join(' ')).not.toContain('report.md')
    expect(run?.args.join(' ')).not.toContain('Remove-Item')
    expect(Buffer.from(run?.args.at(-1) ?? '', 'base64').toString('utf16le')).not.toContain(
      'report'
    )
  })

  it('runs powershell with no shell, a time limit and the rest of the environment', async () => {
    process.env['DIFFBRO_TEST_MARK'] = 'kept'
    await copyPath(String.raw`C:\staged\x.txt`)
    delete process.env['DIFFBRO_TEST_MARK']
    const [run] = powershell.runs()
    expect(run?.command).toMatch(/\\System32\\WindowsPowerShell\\v1\.0\\powershell\.exe$/)
    expect(run?.args.slice(0, 4)).toEqual([
      '-NoProfile',
      '-NonInteractive',
      '-STA',
      '-EncodedCommand'
    ])
    expect(run?.hasShell).toBe(false)
    expect(run?.timeout).toBe(10_000)
    expect(run?.env['DIFFBRO_TEST_MARK']).toBe('kept')
  })

  it('never writes through Electron, which cannot write a drop the shell reads', async () => {
    await copyPath(String.raw`C:\staged\x.txt`)
    expect(pasteboard.clears()).toBe(0)
    expect(pasteboard.flavours()).toEqual([])
  })

  it('fails closed when PowerShell is missing or refuses the script', async () => {
    powershell.failWith('cannot run in this language mode')
    expect(await copyPath(String.raw`C:\staged\x.txt`)).toEqual({
      kind: 'refused',
      code: 'clipboard-failed'
    })
    expect(pasteboard.flavours()).toEqual([])
  })
})

describe('copying as a file', () => {
  beforeEach(() => launchedOn('linux'))

  // The request carries bytes and a name, never a path: nothing here can put
  // an existing file on the pasteboard.
  it('refuses a request of the wrong shape before anything is staged', async () => {
    const refused = { kind: 'refused', code: 'bad-request' }
    expect(await copyAsFile('', 'x')).toEqual(refused)
    expect(await copyAsFile('   ', 'x')).toEqual(refused)
    expect(await copyAsFile(42, 'x')).toEqual(refused)
    expect(await copyAsFile(undefined, 'x')).toEqual(refused)
    expect(await copyAsFile('a.txt', 42)).toEqual(refused)
    expect(await copyAsFile('a.txt', null)).toEqual(refused)
    expect(await copyAsFile('a.txt', { path: '/etc/passwd' })).toEqual(refused)
    expect(await copyAsFile('a.txt', ['x'])).toEqual(refused)
    expect(stagedNames()).toEqual([])
    expect(pasteboard.flavours()).toEqual([])
  })

  it('refuses empty content and content past 64 MiB', async () => {
    expect(await copyAsFile('a.txt', '')).toEqual({ kind: 'refused', code: 'empty' })
    expect(await copyAsFile('a.txt', new Uint8Array(0))).toEqual({ kind: 'refused', code: 'empty' })
    expect(await copyAsFile('a.bin', new Uint8Array(64 * MEBIBYTE + 1))).toEqual({
      kind: 'refused',
      code: 'too-large'
    })
    expect(stagedNames()).toEqual([])
  })

  it('stages a path it was given as a name inside its own directory', async () => {
    expect(await copyAsFile('/etc/passwd', 'x')).toEqual({ kind: 'copied', name: 'etc-passwd.txt' })
    const [path] = pathsFromUriList(pasteboard.flavours()[0]?.buffer.toString('utf8'))
    expect(path?.startsWith(join(stageRoot, 'diffbro-clipboard-'))).toBe(true)
  })

  it('stages text and bytes and puts the staged path on the pasteboard', async () => {
    expect(await copyAsFile('notes.md', '# hi')).toEqual({ kind: 'copied', name: 'notes.md' })
    const [path] = pathsFromUriList(pasteboard.flavours()[0]?.buffer.toString('utf8'))
    expect(readFileSync(path ?? '', 'utf8')).toBe('# hi')
    expect(await copyAsFile('b.json', new Uint8Array([123, 125]))).toEqual({
      kind: 'copied',
      name: 'b.json'
    })
    const [second] = pathsFromUriList(pasteboard.flavours()[0]?.buffer.toString('utf8'))
    expect(readFileSync(second ?? '', 'utf8')).toBe('{}')
  })

  it('answers with what the copy answered when the platform cannot carry a file', async () => {
    await launchedOn('aix')
    expect(await copyAsFile('a.txt', 'x')).toEqual({ kind: 'refused', code: 'unsupported' })
  })

  it('answers on Windows with the staged name, through PowerShell', async () => {
    await launchedOn('win32')
    expect(await copyAsFile('report.md', 'x')).toEqual({ kind: 'copied', name: 'report.md' })
    expect(powershell.runs()[0]?.env['DIFFBRO_CLIP_PATH']?.endsWith('report.md')).toBe(true)
    powershell.failWith('missing')
    expect(await copyAsFile('report.md', 'x')).toEqual({
      kind: 'refused',
      code: 'clipboard-failed'
    })
  })
})

describe('whether a platform can carry a file', () => {
  it.each([
    ['darwin', true],
    ['win32', true],
    ['linux', true],
    ['freebsd', true],
    ['aix', false],
    ['android', false]
  ])('on %s is %s', async (platform, isSupported) => {
    await launchedOn(platform)
    expect(await canCopyAsFile()).toBe(isSupported)
  })
})

import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type Outcome,
  type Window,
  browse,
  choose,
  dialogs,
  disable,
  enable,
  findAgain,
  openWindow,
  quitApp,
  removeProfile,
  resetProfile,
  runnersOnDisk,
  setSnippets,
  setStopAfter,
  start,
  status,
  stop,
  usePath,
  putRunners
} from './channelSubject'

const OFF = { isEnabled: false, path: null, version: null, stopAfterMinutes: 2, candidates: [] }
const BAD_REQUEST = { kind: 'refused', reason: 'bad-request' }
const onPosix = describe.skipIf(process.platform === 'win32')

let bin = ''

// A stand-in interpreter: it notes every argv it was started with, answers
// --version as told, and otherwise prints its argv and its stdin. PATH holds
// only the stand-ins, so what a script runs is named in full.
function program(name: string, versionLine: string, body = 'echo "args:$*"\n/bin/cat'): string {
  const path = join(bin, name)
  const script = [
    '#!/bin/sh',
    'echo "$*" >> "$0.calls"',
    `if [ "$1" = "--version" ]; then echo "${versionLine}"; exit 0; fi`,
    body,
    ''
  ].join('\n')
  writeFileSync(path, script)
  chmodSync(path, 0o755)
  return path
}

function callsOf(path: string): string[] {
  return existsSync(`${path}.calls`) ? readFileSync(`${path}.calls`, 'utf8').trim().split('\n') : []
}

function enableOnDisk(language: string, path: string, changes: object = {}): void {
  const kept = { enabled: true, path, version: '99.1.0', ...changes }
  putRunners({ languages: { [language]: kept }, confirmed: true })
}

async function untilExit(window: Window): Promise<void> {
  const deadline = Date.now() + 5000
  while (!window.events.some((event) => event.name === 'exit') && Date.now() < deadline) {
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
  }
}

const outputOf = (window: Window, stream = 'out'): string =>
  window.events
    .filter((event) => event.name === 'output' && event.stream === stream)
    .map((event) => event.text)
    .join('')

const runIdOf = (outcome: Outcome): string => (outcome.kind === 'started' ? outcome.runId : '')

const reasonOf = (window: Window): string | undefined =>
  window.events.find((event) => event.name === 'exit')?.reason

beforeEach(() => {
  resetProfile()
  bin = mkdtempSync(join(tmpdir(), 'diffbro-runner-bin-'))
  vi.stubEnv('PATH', bin)
})

afterEach(() => {
  quitApp()
  vi.unstubAllEnvs()
  rmSync(bin, { force: true, recursive: true })
})

afterAll(removeProfile)

describe('what the window is told about the languages', () => {
  it('is each one it can run, and never whether the warning was answered', async () => {
    putRunners({ confirmed: true, languages: { shell: { enabled: true, path: '/bin/sh' } } })
    expect(await status()).toEqual({ php: OFF, python: OFF, curl: OFF })
  })

  it('is everything off for a file that is missing or corrupt', async () => {
    expect(await status()).toEqual({ php: OFF, python: OFF, curl: OFF })
    putRunners('{ not json')
    expect(await status()).toEqual({ php: OFF, python: OFF, curl: OFF })
  })
})

describe('the minutes a run may go on for, set from the window', () => {
  it.each([[-1], [1.5], ['2'], [null], [undefined], [Number.NaN], [1441], [{}]])(
    'are never %j, and nothing is written',
    async (minutes) => {
      expect(await setStopAfter('python', minutes)).toEqual(BAD_REQUEST)
      expect(await setStopAfter('shell', 2)).toEqual(BAD_REQUEST)
      expect(runnersOnDisk()).toBeNull()
    }
  )

  it('are kept for that language alone, zero as no limit, and turn nothing on', async () => {
    const answer = await setStopAfter('python', 5)
    expect(answer).toMatchObject({
      kind: 'status',
      status: { python: { stopAfterMinutes: 5, isEnabled: false }, php: { stopAfterMinutes: 2 } }
    })
    expect(await setStopAfter('php', 0)).toMatchObject({ status: { php: { stopAfterMinutes: 0 } } })
    expect(await status()).toMatchObject({
      python: { stopAfterMinutes: 5 },
      php: { stopAfterMinutes: 0 }
    })
  })
})

describe('turning a language off', () => {
  it('refuses a language it cannot run', async () => {
    expect(await disable('shell')).toEqual(BAD_REQUEST)
    expect(await disable(undefined)).toEqual(BAD_REQUEST)
  })

  it('keeps its program, so turning it on again finds it', async () => {
    enableOnDisk('php', '/opt/php')
    expect(await disable('php')).toMatchObject({
      kind: 'status',
      status: { php: { isEnabled: false, path: '/opt/php', version: '99.1.0' } }
    })
    expect(runnersOnDisk()).toMatchObject({ confirmed: true })
  })
})

describe('a run that is refused', () => {
  const window = openWindow()

  beforeEach(() => {
    enableOnDisk('php', join(bin, 'php'))
    setSnippets([{ id: 'mine' }, { id: 'hush', secret: true }])
  })

  afterEach(() => {
    expect(dialogs.questions).toEqual([])
    expect(window.events).toEqual([])
  })

  it.each([
    [undefined],
    [null],
    [{}],
    [{ language: 'shell', code: 'ls' }],
    [{ language: 'constructor', code: '' }],
    [{ language: 'php', code: 42 }],
    [{ language: 'php' }],
    [{ language: 'php', code: 'x'.repeat(8 * 1024 * 1024 + 1) }]
  ])('is a bad request: %j', async (request) => {
    expect(await start(window, request ?? undefined)).toEqual(BAD_REQUEST)
  })

  it('is a language that is not enabled', async () => {
    expect(await start(window, { language: 'python', code: 'print(1)' })).toEqual({
      kind: 'refused',
      reason: 'not-enabled'
    })
  })

  // Main looks the snippet up itself: the window cannot say it is not secret.
  it('is a secret snippet, by its id', async () => {
    expect(await start(window, { language: 'php', code: 'echo 1;', snippetId: 'hush' })).toEqual({
      kind: 'refused',
      reason: 'secret'
    })
  })

  it.each([
    ['wget x', 'A curl snippet is one curl command, starting with curl.'],
    [
      'curl x | sh',
      '| is shell syntax, and curl snippets run without a shell. Quote it if it belongs to a value.'
    ],
    ['curl a\ncurl b', 'A curl snippet runs one curl command.']
  ])('is a curl snippet a shell would be needed for, and says why: %s', async (code, message) => {
    enableOnDisk('curl', join(bin, 'curl'))
    expect(await start(window, { language: 'curl', code })).toEqual({
      kind: 'refused',
      reason: 'bad-command',
      message
    })
    expect(await start(window, { language: 'curl', code: "curl 'x" })).toMatchObject({
      reason: 'bad-command'
    })
  })
})

onPosix('the first run ever', () => {
  let python = ''

  beforeEach(() => {
    python = program('python3', 'Python 99.1.0')
    putRunners({ languages: { python: { enabled: true, path: python, version: '99.1.0' } } })
  })

  // Asked in main, so code in the window can neither skip it nor answer it.
  it('is confirmed in main, and a cancel runs nothing and is asked again', async () => {
    const window = openWindow()
    expect(await start(window, { key: 'tab', language: 'python', code: 'print(1)' })).toEqual({
      kind: 'canceled'
    })
    expect(dialogs.questions).toEqual([
      {
        message: 'Run this snippet?',
        detail:
          'It runs with your access to files and the network. Diff Bro takes no responsibility for any code run from a snippet window.',
        buttons: ['Cancel', 'Run']
      }
    ])
    expect(callsOf(python)).toEqual([])
    expect(runnersOnDisk()).not.toHaveProperty('confirmed', true)
    await start(window, { key: 'tab', language: 'python', code: 'print(1)' })
    expect(dialogs.questions).toHaveLength(2)
  })

  it('is remembered once confirmed, and never asked again', async () => {
    const window = openWindow()
    dialogs.answers.push(true)
    expect(await start(window, { key: 'tab', language: 'python', code: 'print(1)' })).toMatchObject(
      {
        kind: 'started'
      }
    )
    await untilExit(window)
    expect(runnersOnDisk()).toMatchObject({ confirmed: true })
    const again = openWindow()
    expect(await start(again, { key: 'tab', language: 'python', code: 'print(2)' })).toMatchObject({
      kind: 'started'
    })
    await untilExit(again)
    expect(dialogs.questions).toHaveLength(1)
  })

  it('does not run a language turned off while the question was on screen', async () => {
    const window = openWindow()
    dialogs.answers.push(true)
    dialogs.whileAsked = (): void => {
      putRunners({ languages: { python: { enabled: false, path: python } } })
    }
    expect(await start(window, { key: 'tab', language: 'python', code: 'print(1)' })).toEqual({
      kind: 'refused',
      reason: 'not-enabled'
    })
    expect(callsOf(python)).toEqual([])
  })
})

onPosix('a run', () => {
  it('starts the program main holds with a fixed argv, and the code on stdin', async () => {
    const python = program('python3', 'Python 99.1.0')
    enableOnDisk('python', python, { stopAfterMinutes: 7 })
    const window = openWindow()
    const answer = await start(window, {
      key: 'tab-1',
      language: 'python',
      code: 'print("$(id) `id` ; rm")',
      path: '/bin/sh',
      args: ['-c', 'id'],
      exe: '/bin/sh'
    })
    expect(answer).toEqual({
      kind: 'started',
      runId: runIdOf(answer),
      version: '99.1.0',
      stopAfterMinutes: 7
    })
    expect(runIdOf(answer)).toMatch(/^[0-9a-f-]{36}$/)
    await untilExit(window)
    expect(callsOf(python)).toEqual(['-u -'])
    expect(outputOf(window)).toBe('args:-u -\nprint("$(id) `id` ; rm")')
    expect(window.events.at(-1)).toMatchObject({
      name: 'exit',
      key: 'tab-1',
      runId: runIdOf(answer),
      reason: 'exit',
      code: 0
    })
    expect(window.events.every((event) => event.key === 'tab-1')).toBe(true)
  })

  it('gives php its opening tag, and curl its argv with nothing on stdin', async () => {
    const php = program('php', 'PHP 99.1.0 (cli)')
    const curl = program('curl', 'curl 99.1.0 (stand-in)')
    putRunners({
      confirmed: true,
      languages: { php: { enabled: true, path: php }, curl: { enabled: true, path: curl } }
    })
    const first = openWindow()
    await start(first, { key: 'a', language: 'php', code: 'echo 1;' })
    await untilExit(first)
    expect(outputOf(first)).toBe('args:\n<?php\necho 1;')
    const second = openWindow()
    await start(second, { key: 'a', language: 'curl', code: "curl -s 'a b' \\\n https://x" })
    await untilExit(second)
    expect(callsOf(curl)).toEqual(['--no-progress-meter -s a b https://x'])
    expect(outputOf(second)).toBe('args:--no-progress-meter -s a b https://x\n')
  })

  it('stops only for the window that started it', async () => {
    const python = program('python3', 'Python 99.1.0', '/bin/sleep 30')
    enableOnDisk('python', python)
    const owner = openWindow()
    const other = openWindow()
    const answer = await start(owner, { key: 'tab', language: 'python', code: '' })
    const runId = runIdOf(answer)
    await stop(other, runId)
    await stop(owner, 'not-a-run')
    await new Promise((resolve) => {
      setTimeout(resolve, 150)
    })
    expect(owner.events).toEqual([])
    await stop(owner, runId)
    await untilExit(owner)
    expect(reasonOf(owner)).toBe('stopped')
    expect(other.events).toEqual([])
  })

  it('is replaced by another in the same tab, and left alone by one in another', async () => {
    const python = program('python3', 'Python 99.1.0', '/bin/sleep 30')
    enableOnDisk('python', python)
    const window = openWindow()
    const first = await start(window, { key: 'a', language: 'python', code: '' })
    await start(window, { key: 'b', language: 'python', code: '' })
    await start(window, { key: 'a', language: 'python', code: '' })
    await untilExit(window)
    expect(window.events.filter((event) => event.name === 'exit')).toMatchObject([
      { key: 'a', runId: runIdOf(first), reason: 'stopped' }
    ])
  })

  it('stops when its window closes, and nothing is sent to a window that has gone', async () => {
    const python = program('python3', 'Python 99.1.0', 'echo started\n/bin/sleep 30')
    enableOnDisk('python', python)
    const closing = openWindow()
    const staying = openWindow()
    await start(closing, { key: 'a', language: 'python', code: '' })
    await start(staying, { key: 'a', language: 'python', code: '' })
    await vi.waitFor(() => {
      expect(outputOf(staying)).toBe('started\n')
    })
    const seen = closing.events.length
    closing.close()
    await new Promise((resolve) => {
      setTimeout(resolve, 1300)
    })
    expect(closing.events).toHaveLength(seen)
    expect(reasonOf(staying)).toBeUndefined()
    quitApp()
    await untilExit(staying)
    expect(reasonOf(staying)).toBe('stopped')
  })
})

onPosix('turning a language on', () => {
  it('refuses a language it cannot run, before anything is asked', async () => {
    for (const language of ['shell', 'constructor', undefined, 7]) {
      expect(await enable(language)).toEqual(BAD_REQUEST)
      expect(await browse(language)).toEqual(BAD_REQUEST)
      expect(await choose(language, 0)).toEqual(BAD_REQUEST)
      expect(await usePath(language, '/bin/sh')).toEqual(BAD_REQUEST)
      expect(await findAgain(language)).toEqual(BAD_REQUEST)
    }
    expect(dialogs.questions).toEqual([])
    expect(dialogs.pickTitles).toEqual([])
  })

  // Every candidate found is run with --version, so nothing is looked for
  // before the user has agreed.
  it('asks first, and a cancel looks for nothing, runs nothing and writes nothing', async () => {
    const python = program('python3', 'Python 99.1.0')
    expect(await enable('python')).toEqual({ kind: 'canceled' })
    expect(dialogs.questions).toEqual([
      {
        message: 'Run Python snippets?',
        detail:
          'Snippets run with Python on this computer, with your access to files and the network. Diff Bro looks for the program next, and asks you to pick it if none is found.',
        buttons: ['Cancel', 'Continue']
      }
    ])
    expect(callsOf(python)).toEqual([])
    expect(runnersOnDisk()).toBeNull()
  })

  it('adopts the newest program found, and tells the window what was found', async () => {
    const python = program('python3', 'Python 99.1.0')
    dialogs.answers.push(true)
    const answer = await enable('python')
    expect(answer).toMatchObject({
      kind: 'status',
      status: { python: { isEnabled: true, path: python, version: '99.1.0' } }
    })
    expect(answer).not.toHaveProperty('notice')
    expect(callsOf(python).every((call) => call === '--version')).toBe(true)
    expect(runnersOnDisk()).toMatchObject({
      languages: { python: { enabled: true, path: python, version: '99.1.0' } }
    })
    const found = (await status())['python']?.candidates ?? []
    expect(found[0]).toEqual({ path: python, version: '99.1.0' })
    expect(dialogs.pickTitles).toEqual([])
  })

  it('keeps a remembered program that is still there, and looks no further', async () => {
    const elsewhere = mkdtempSync(join(tmpdir(), 'diffbro-runner-kept-'))
    const kept = join(elsewhere, 'my-python')
    writeFileSync(kept, '#!/bin/sh\necho "Python 3.1.4"\n')
    chmodSync(kept, 0o755)
    const newer = program('python3', 'Python 99.1.0')
    putRunners({ languages: { python: { enabled: false, path: kept, version: '3.1.4' } } })
    dialogs.answers.push(true)
    expect(await enable('python')).toMatchObject({
      status: { python: { isEnabled: true, path: kept, version: '3.1.4' } }
    })
    expect(callsOf(newer)).toEqual([])
    rmSync(elsewhere, { force: true, recursive: true })
  })

  it('says so when the remembered program has gone and another was found', async () => {
    const python = program('python3', 'Python 99.1.0')
    putRunners({ languages: { python: { enabled: false, path: join(bin, 'gone') } } })
    dialogs.answers.push(true)
    expect(await enable('python')).toMatchObject({
      kind: 'status',
      notice: 'redetected',
      status: { python: { isEnabled: true, path: python } }
    })
  })

  // Every route must answer --version as that language.
  it('refuses a program that answers as something else, and turns nothing on', async () => {
    const impostor = program('not-python', 'PHP 8.3.6 (cli)')
    putRunners({ languages: { python: { enabled: false, path: impostor } } })
    dialogs.answers.push(true)
    expect(await enable('python')).toEqual({ kind: 'refused', reason: 'not-that-language' })
    expect(await status()).toMatchObject({ python: { isEnabled: false, path: impostor } })
  })
})

async function usePathConfirmed(path: string): Promise<Outcome> {
  dialogs.answers.push(true)
  return usePath('python', path)
}

onPosix('changing the program of a language', () => {
  it('through the file picker main shows adopts it, and turns nothing on', async () => {
    const python = program('other-python', 'Python 3.1.4')
    dialogs.picks.push(null, python)
    expect(await browse('python')).toEqual({ kind: 'canceled' })
    expect(await browse('python')).toMatchObject({
      kind: 'status',
      status: { python: { isEnabled: false, path: python, version: '3.1.4' } }
    })
    expect(dialogs.pickTitles).toEqual(['Choose the Python program', 'Choose the Python program'])
    expect(dialogs.questions).toEqual([])
    dialogs.picks.push(program('impostor', 'curl 8.7.1'))
    expect(await browse('python')).toEqual({ kind: 'refused', reason: 'not-that-language' })
  })

  // The window names a row of what main found, never a path.
  it('by a row main found adopts that row, and refuses a row that is not one', async () => {
    expect(await choose('php', 0)).toEqual(BAD_REQUEST)
    const python = program('python3', 'Python 99.1.0')
    dialogs.answers.push(true)
    await enable('python')
    const found = (await status())['python']?.candidates ?? []
    for (const index of [-1, found.length, 0.5, '0', null, undefined, python, { path: python }]) {
      expect(await choose('python', index)).toEqual(BAD_REQUEST)
    }
    await usePathConfirmed(program('typed', 'Python 3.1.4'))
    expect(await choose('python', 0)).toMatchObject({
      kind: 'status',
      status: { python: { path: python, version: '99.1.0', isEnabled: true } }
    })
  })

  it.each([
    [42, 'bad-request'],
    ['', 'bad-request'],
    [null, 'bad-request'],
    ['/a\0b', 'bad-request'],
    [`/${'a'.repeat(4096)}`, 'bad-request'],
    ['python3', 'not-absolute'],
    ['./python3', 'not-absolute'],
    ['//host/share/python3', 'not-absolute'],
    ['/no/such/program', 'not-a-program'],
    [tmpdir(), 'not-a-program']
  ])('by a typed path refuses %j before anything is asked or run', async (path, reason) => {
    expect(await usePath('python', path)).toEqual({ kind: 'refused', reason })
    expect(dialogs.questions).toEqual([])
  })

  it('by a typed path refuses a file that cannot be executed', async () => {
    const notes = join(bin, 'notes.txt')
    writeFileSync(notes, 'Python 3.12.1')
    expect(await usePath('python', notes)).toEqual({ kind: 'refused', reason: 'not-a-program' })
    mkdirSync(join(bin, 'folder'))
    expect(await usePath('python', join(bin, 'folder'))).toEqual({
      kind: 'refused',
      reason: 'not-a-program'
    })
  })

  // The path is shown before anything runs, --version included.
  it('by a typed path shows the path in main first, and a cancel runs nothing', async () => {
    const python = program('typed-python', 'Python 3.1.4')
    expect(await usePath('python', python)).toEqual({ kind: 'canceled' })
    expect(dialogs.questions).toEqual([
      {
        message: 'Use this program for Python?',
        detail: `Snippets will run with ${python}`,
        buttons: ['Cancel', 'Use']
      }
    ])
    expect(callsOf(python)).toEqual([])
    expect(runnersOnDisk()).toBeNull()
  })

  it('by a typed path adopts it once confirmed, if it is that language, and turns nothing on', async () => {
    const python = program('typed-python', 'Python 3.1.4')
    expect(await usePathConfirmed(python)).toMatchObject({
      kind: 'status',
      status: { python: { isEnabled: false, path: python, version: '3.1.4' } }
    })
    expect(callsOf(python)).toEqual(['--version'])
    expect(await usePathConfirmed(program('impostor', 'PHP 8.3.6'))).toEqual({
      kind: 'refused',
      reason: 'not-that-language'
    })
    expect(await status()).toMatchObject({ python: { path: python } })
  })
})

onPosix('looking for programs again', () => {
  it('is refused until the language is on', async () => {
    const python = program('python3', 'Python 99.1.0')
    expect(await findAgain('python')).toEqual({ kind: 'refused', reason: 'not-enabled' })
    putRunners({ languages: { python: { enabled: false, path: python } } })
    expect(await findAgain('python')).toEqual({ kind: 'refused', reason: 'not-enabled' })
    expect(callsOf(python)).toEqual([])
  })

  it('lists what it found, newest first, and changes nothing', async () => {
    const kept = join(bin, 'kept')
    const python = program('python3', 'Python 99.1.0')
    enableOnDisk('python', kept, { version: '3.1.4' })
    const answer = await findAgain('python')
    expect(answer).toMatchObject({
      kind: 'status',
      status: { python: { isEnabled: true, path: kept, version: '3.1.4' } }
    })
    expect(answer.kind === 'status' ? answer.status['python']?.candidates[0] : null).toEqual({
      path: python,
      version: '99.1.0'
    })
    expect(dialogs.questions).toEqual([])
  })
})

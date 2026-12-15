import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { isStopAfterMinutes, keepEnabled, refusalFor, settingsAt, settingsFrom } from './subject'

const OFF = { isEnabled: false, path: null, version: null, stopAfterMinutes: 2 }

let directory = ''
let file = ''

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'diffbro-runner-settings-'))
  file = join(directory, 'runners.json')
})

afterEach(() => {
  rmSync(directory, { force: true, recursive: true })
})

describe('the runners file, which only main writes', () => {
  it('reads as every language off and nothing confirmed when missing, corrupt or empty', () => {
    const allOff = { languages: { php: OFF, python: OFF, curl: OFF }, isConfirmed: false }
    expect(settingsAt(file)).toEqual(allOff)
    writeFileSync(file, '{ not json')
    expect(settingsAt(file)).toEqual(allOff)
    for (const raw of [
      null,
      undefined,
      42,
      'text',
      [],
      {},
      { languages: null },
      { languages: 7 }
    ]) {
      expect(settingsFrom(raw)).toEqual(allOff)
    }
  })

  it.each([
    [{ enabled: true }],
    [{ enabled: true, path: 42 }],
    [{ enabled: true, path: '' }],
    [{ enabled: true, path: null }],
    [{ enabled: 'yes', path: '/bin/php' }],
    [{ enabled: 1, path: '/bin/php' }],
    ['nonsense'],
    [null]
  ])('leaves a language off when it holds %j', (php) => {
    expect(settingsFrom({ languages: { php } }).languages['php']?.isEnabled).toBe(false)
  })

  it('knows only the languages it can run, whatever the file names', () => {
    const shell = { enabled: true, path: '/bin/sh' }
    const settings = settingsFrom({
      languages: { shell, constructor: shell, ['__proto__']: shell }
    })
    expect(Object.keys(settings.languages)).toEqual(['php', 'python', 'curl'])
  })

  it('takes only a literal true as the warning having been answered', () => {
    expect(settingsFrom({ confirmed: true }).isConfirmed).toBe(true)
    for (const confirmed of ['true', 1, {}, null]) {
      expect(settingsFrom({ confirmed }).isConfirmed).toBe(false)
    }
  })

  it('keeps a well-formed language, and a version only when it is text', () => {
    const php = { enabled: true, path: '/bin/php', version: '8.3.6', stopAfterMinutes: 5 }
    expect(settingsFrom({ languages: { php }, confirmed: true })).toEqual({
      languages: {
        php: { isEnabled: true, path: '/bin/php', version: '8.3.6', stopAfterMinutes: 5 },
        python: OFF,
        curl: OFF
      },
      isConfirmed: true
    })
    expect(
      settingsFrom({ languages: { php: { ...php, version: 8 } } }).languages['php']?.version
    ).toBeNull()
  })

  it('keeps the path of a language that is off, so turning it on again finds it', () => {
    const python = { enabled: false, path: '/bin/python3' }
    expect(settingsFrom({ languages: { python } }).languages['python']).toEqual({
      ...OFF,
      path: '/bin/python3'
    })
  })

  it('is written under the names it has always had, and reads back whole', () => {
    keepEnabled(file, 'python', { path: '/bin/python3', version: '3.12.1' })
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      languages: {
        php: { enabled: false, path: null, version: null, stopAfterMinutes: 2 },
        python: { enabled: true, path: '/bin/python3', version: '3.12.1', stopAfterMinutes: 2 },
        curl: { enabled: false, path: null, version: null, stopAfterMinutes: 2 }
      },
      confirmed: false
    })
    expect(settingsAt(file).languages['python']).toEqual({
      isEnabled: true,
      path: '/bin/python3',
      version: '3.12.1',
      stopAfterMinutes: 2
    })
  })
})

describe('the minutes a run may go on for', () => {
  // A day at most: past 2^31 ms a timer fires at once instead of never.
  it.each([
    [-1],
    [0.5],
    ['2'],
    [null],
    [undefined],
    [Number.NaN],
    [Infinity],
    [1441],
    [true],
    [{}]
  ])('are never %j', (minutes) => {
    expect(isStopAfterMinutes(minutes)).toBe(false)
    const python = { stopAfterMinutes: minutes }
    expect(settingsFrom({ languages: { python } }).languages['python']?.stopAfterMinutes).toBe(2)
  })

  it.each([[0], [1], [2], [1440]])('may be %j, where zero is no limit', (minutes) => {
    expect(isStopAfterMinutes(minutes)).toBe(true)
    const python = { stopAfterMinutes: minutes }
    expect(settingsFrom({ languages: { python } }).languages['python']?.stopAfterMinutes).toBe(
      minutes
    )
  })
})

describe('what may run', () => {
  const runners = { languages: { php: { enabled: true, path: '/bin/php', version: '8.3.6' } } }
  const store = { entries: [{ id: 'mine' }, { id: 'hush', secret: true }] }
  const request = (changes: object = {}): Parameters<typeof refusalFor>[0] => ({
    language: 'php',
    code: 'echo 1;',
    snippetId: null,
    runners,
    store,
    ...changes
  })

  it.each([
    ['a language it cannot run', { language: 'shell' }],
    ['a language every object has', { language: 'constructor' }],
    ['no language', { language: undefined }],
    ['code that is not text', { code: 42 }],
    ['no code', { code: undefined }],
    ['code past eight mebibytes', { code: 'x'.repeat(8 * 1024 * 1024 + 1) }]
  ])('is never %s', (_name, changes) => {
    expect(refusalFor(request(changes))).toBe('bad-request')
  })

  it('is never a language that is off, whatever path it holds', () => {
    const off = { languages: { php: { enabled: false, path: '/bin/php' } } }
    expect(refusalFor(request({ runners: off }))).toBe('not-enabled')
    expect(refusalFor(request({ language: 'python' }))).toBe('not-enabled')
    expect(refusalFor(request({ runners: null }))).toBe('not-enabled')
  })

  // Its promise is that the contents land nowhere readable; a script can print them.
  it('is never a secret snippet', () => {
    expect(refusalFor(request({ snippetId: 'hush' }))).toBe('secret')
  })

  it('is never a curl snippet that is not one curl command', () => {
    const curl = { languages: { curl: { enabled: true, path: '/usr/bin/curl' } } }
    expect(refusalFor(request({ language: 'curl', code: 'curl x | sh', runners: curl }))).toBe(
      'bad-command'
    )
    expect(refusalFor(request({ language: 'curl', code: 'curl x', runners: curl }))).toBeNull()
  })

  it('is an enabled language, with a snippet that is not secret or with none', () => {
    expect(refusalFor(request())).toBeNull()
    expect(refusalFor(request({ snippetId: 'mine' }))).toBeNull()
    expect(refusalFor(request({ snippetId: 'unknown' }))).toBeNull()
    expect(refusalFor(request({ code: 'x'.repeat(8 * 1024 * 1024) }))).toBeNull()
    expect(refusalFor(request({ snippetId: 'mine', store: null }))).toBeNull()
  })
})

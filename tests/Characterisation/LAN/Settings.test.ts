import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  NAME_MAX,
  SILENCE_CHOICES,
  type Settings,
  isPopupShown,
  defaultSettings,
  keepSettings,
  normalizedSettings,
  settingsAt,
  shownComputerName,
  silencedBy,
  withPopups
} from './rulesSubject'

const DEFAULTS: Settings = {
  isEnabled: true,
  isVisible: true,
  hasPopups: true,
  silencedUntil: 0,
  name: 'Anas-MacBook'
}
const NOW = 1_700_000_000_000

describe('the name this computer is shown under', () => {
  it.each([
    ['Anas-MacBook.local', 'Anas-MacBook'],
    ['host.example.com', 'host'],
    ['Ana’s MacBook Pro', 'Ana’s MacBook Pro'],
    ['Ana M. MacBook', 'Ana M. MacBook'],
    ['  padded  ', 'padded'],
    ['', 'Diff Bro'],
    ['   ', 'Diff Bro'],
    ['.local', 'Diff Bro']
  ])('reads %j as %j', (raw, shown) => {
    expect(shownComputerName(raw)).toBe(shown)
  })

  it.each([[null], [undefined], [7], [{}]])('falls back for %j', (raw) => {
    expect(shownComputerName(raw)).toBe('Diff Bro')
  })

  it('is cut to 64 characters, never mid-character', () => {
    expect(shownComputerName('x'.repeat(100))).toBe('x'.repeat(64))
    expect(shownComputerName('🙂'.repeat(100))).toBe('🙂'.repeat(64))
    expect(NAME_MAX).toBe(64)
  })
})

describe('settings', () => {
  it('start with sharing on, visible, and notifications shown', () => {
    expect(defaultSettings('Anas-MacBook.local')).toEqual(DEFAULTS)
  })

  it.each([[null], [undefined], ['on'], [7], [[]], [{}]])(
    'are the defaults for a file of %j',
    (saved) => {
      expect(normalizedSettings(saved, 'Anas-MacBook.local')).toEqual(DEFAULTS)
    }
  )

  it('take each value only when it is of its kind', () => {
    const saved = { enabled: 'no', visible: 0, popups: null, silencedUntil: '5', name: 7 }
    expect(normalizedSettings(saved, 'Anas-MacBook.local')).toEqual(DEFAULTS)
    const real = { enabled: false, visible: false, popups: false, silencedUntil: 5, name: ' Ana ' }
    expect(normalizedSettings(real, 'x')).toEqual({
      isEnabled: false,
      isVisible: false,
      hasPopups: false,
      silencedUntil: 5,
      name: 'Ana'
    })
  })

  it.each([[-1], [0], [1.5], [Number.MAX_SAFE_INTEGER + 1], [Number.NaN]])(
    'read a silence until %j as none',
    (silencedUntil) => {
      expect(normalizedSettings({ silencedUntil }, 'x').silencedUntil).toBe(0)
    }
  )

  it('cut a saved name to 64 characters, and fall back for a blank one', () => {
    expect(normalizedSettings({ name: 'y'.repeat(100) }, 'x').name).toBe('y'.repeat(64))
    expect(normalizedSettings({ name: '   ' }, 'Anas-MacBook.local').name).toBe('Anas-MacBook')
    expect(normalizedSettings({ name: 'has.dots.kept' }, 'x').name).toBe('has.dots.kept')
  })

  it('drop anything else a file holds', () => {
    const kept = normalizedSettings({ admin: true, __proto__: { enabled: false } }, 'x')
    expect(Object.keys(kept).toSorted()).toEqual(
      ['hasPopups', 'isEnabled', 'isVisible', 'name', 'silencedUntil'].toSorted()
    )
  })
})

describe('silencing notifications', () => {
  it('offers these lengths, in minutes, and forever', () => {
    expect(SILENCE_CHOICES).toEqual([1, 5, 10, 30, 60, 1440, 'forever'])
  })

  it('holds for the minutes chosen, and leaves the switch on', () => {
    expect(silencedBy(DEFAULTS, 5, NOW)).toEqual({ ...DEFAULTS, silencedUntil: NOW + 300_000 })
    expect(isPopupShown(silencedBy(DEFAULTS, 5, NOW), NOW + 299_999)).toBe(false)
    expect(isPopupShown(silencedBy(DEFAULTS, 5, NOW), NOW + 300_000)).toBe(true)
  })

  it('turns the switch off forever, with no time left to run', () => {
    const timed = silencedBy(DEFAULTS, 60, NOW)
    expect(silencedBy(timed, 'forever', NOW)).toEqual({ ...DEFAULTS, hasPopups: false })
    expect(isPopupShown(silencedBy(timed, 'forever', NOW), NOW * 2)).toBe(false)
  })

  it.each([[2], [0], [-5], ['5'], ['always'], [null], [undefined], [Number.POSITIVE_INFINITY]])(
    'changes nothing for a choice of %j',
    (choice) => {
      expect(silencedBy(DEFAULTS, choice, NOW)).toEqual(DEFAULTS)
    }
  )

  it('ends when notifications are turned back on, and is kept when they are turned off', () => {
    const timed = silencedBy(DEFAULTS, 60, NOW)
    expect(withPopups(timed, true)).toEqual(DEFAULTS)
    expect(withPopups(timed, false)).toEqual({ ...timed, hasPopups: false })
  })
})

let root = ''
let file = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-lan-settings-'))
  file = join(root, 'lan.json')
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('the settings file', () => {
  it('reads as the defaults when it is missing or does not parse', () => {
    expect(settingsAt(file, 'Anas-MacBook.local')).toEqual(DEFAULTS)
    writeFileSync(file, '{ nope')
    expect(settingsAt(file, 'Anas-MacBook.local')).toEqual(DEFAULTS)
  })

  // The file keeps the names it has always had.
  it('is written whole under its own names, for its owner only, and reads back', () => {
    const changed = { ...DEFAULTS, isVisible: false, silencedUntil: 9, name: 'Ana' }
    keepSettings(file, changed)
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      enabled: true,
      visible: false,
      popups: true,
      silencedUntil: 9,
      name: 'Ana'
    })
    expect(settingsAt(file, 'x')).toEqual(changed)
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o777).toBe(0o600)
    expect(() => {
      statSync(`${file}.tmp`)
    }).toThrow()
  })
})

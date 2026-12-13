import { describe, expect, it } from 'vitest'
import {
  type CloseRequest,
  hasTray,
  loginItemSettings,
  shouldHideOnClose,
  isHiddenLaunch,
  trayMenuRows
} from './mainSubject'

const WINDOWS: CloseRequest = { platform: 'win32', isCloseToTray: true, isQuitting: false }

describe('hasTray', () => {
  it('is Windows only', () => {
    expect(hasTray('win32')).toBe(true)
    expect(hasTray('darwin')).toBe(false)
    expect(hasTray('linux')).toBe(false)
  })

  it('takes the platform exactly as Node names it', () => {
    expect(hasTray('WIN32')).toBe(false)
    expect(hasTray('cygwin')).toBe(false)
    expect(hasTray('')).toBe(false)
  })
})

describe('shouldHideOnClose', () => {
  it('hides the window on Windows when the setting is on', () => {
    expect(shouldHideOnClose(WINDOWS)).toBe(true)
  })

  it('lets the close through once something has asked the app to quit', () => {
    expect(shouldHideOnClose({ ...WINDOWS, isQuitting: true })).toBe(false)
  })

  it('lets the close through when the user turned the setting off', () => {
    expect(shouldHideOnClose({ ...WINDOWS, isCloseToTray: false })).toBe(false)
  })

  it('treats an unset preference as on', () => {
    expect(shouldHideOnClose({ platform: 'win32', isQuitting: false })).toBe(true)
  })

  it('never hides where there is no tray to recover the window from', () => {
    expect(shouldHideOnClose({ ...WINDOWS, platform: 'darwin' })).toBe(false)
    expect(shouldHideOnClose({ ...WINDOWS, platform: 'linux' })).toBe(false)
  })

  it('lets a quit through with the setting unset', () => {
    expect(shouldHideOnClose({ platform: 'win32', isQuitting: true })).toBe(false)
  })
})

describe('isHiddenLaunch', () => {
  it('is what the login item passes', () => {
    expect(isHiddenLaunch([String.raw`C:\DiffBro.exe`, '--hidden'])).toBe(true)
  })

  it('is off for an ordinary launch', () => {
    expect(isHiddenLaunch([String.raw`C:\DiffBro.exe`])).toBe(false)
    expect(isHiddenLaunch([])).toBe(false)
    expect(isHiddenLaunch(undefined)).toBe(false)
  })

  it('takes the switch only exactly as the login item writes it', () => {
    expect(isHiddenLaunch(['--HIDDEN'])).toBe(false)
    expect(isHiddenLaunch(['--hidden=1'])).toBe(false)
    expect(isHiddenLaunch(['hidden'])).toBe(false)
    expect(isHiddenLaunch(null)).toBe(false)
  })
})

describe('trayMenuRows', () => {
  it('offers a way back to the window and a way out of the app', () => {
    const ids = trayMenuRows().map((row) => row.id)
    expect(ids).toContain('open')
    expect(ids).toContain('exit')
  })

  it('names catalogue keys, never translated text', () => {
    for (const row of trayMenuRows()) {
      if (row.id === 'separator') continue
      expect(row.labelKey).toMatch(/^tray\./)
    }
  })

  it('is open, Quick Look, a separator and exit, in that order', () => {
    expect(trayMenuRows()).toEqual([
      { id: 'open', labelKey: 'tray.open' },
      { id: 'quickLook', labelKey: 'tray.quickLook' },
      { id: 'separator', labelKey: null },
      { id: 'exit', labelKey: 'tray.exit' }
    ])
  })

  it('hands out a fresh menu each time', () => {
    const first = trayMenuRows()
    first.pop()
    expect(trayMenuRows()).toHaveLength(4)
  })
})

describe('loginItemSettings', () => {
  it('asks for a hidden launch, so signing in does not throw a window up', () => {
    expect(loginItemSettings(true)).toEqual({ ['openAtLogin']: true, args: ['--hidden'] })
  })

  it('coerces anything that is not true to off', () => {
    expect(loginItemSettings(false).openAtLogin).toBe(false)
    expect(loginItemSettings(undefined).openAtLogin).toBe(false)
    expect(loginItemSettings('yes').openAtLogin).toBe(false)
    expect(loginItemSettings(1).openAtLogin).toBe(false)
  })

  it('never carries a path', () => {
    expect(JSON.stringify(loginItemSettings(true))).not.toMatch(/exe|path/i)
  })

  it('passes the hidden switch even when turning the login item off', () => {
    expect(loginItemSettings(false)).toEqual({ ['openAtLogin']: false, args: ['--hidden'] })
  })
})

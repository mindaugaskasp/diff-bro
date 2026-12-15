import { afterEach, describe, expect, it, vi } from 'vitest'
import { launcherTheme } from '../../../../src/App/RendererProcess/QuickLook/launcherTheme'
import { themeForDay } from '../../../../src/Modules/Settings/Domain/Theme/themeForDay'

const keepStored = (kept: Readonly<Record<string, string>>): void => {
  Reflect.set(window, 'api', { storeLoad: (name: string): string | null => kept[name] ?? null })
}

const asksForDark = (isDark: boolean): void => {
  Reflect.set(window, 'matchMedia', () => ({ matches: isDark }))
}

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
  Reflect.deleteProperty(window, 'matchMedia')
  vi.useRealTimers()
})

describe('the launcher’s theme', () => {
  it('is the theme the main window stored', () => {
    keepStored({ theme: 'nord' })
    expect(launcherTheme()).toBe('nord')
  })

  it('follows the system where the stored choice is System, or nothing', () => {
    keepStored({ theme: 'system' })
    asksForDark(true)
    expect(launcherTheme()).toBe('dark')
    keepStored({})
    asksForDark(false)
    expect(launcherTheme()).toBe('light')
  })

  it('is the day’s theme while the daily rotation is on', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 13, 12))
    keepStored({ theme: 'nord', settings: JSON.stringify({ rotateThemeDaily: true }) })
    expect(launcherTheme()).toBe(themeForDay(new Date(2026, 11, 13)))
  })

  it('keeps the stored theme where the settings are off, odd or unreadable', () => {
    for (const settings of [
      JSON.stringify({ rotateThemeDaily: false }),
      JSON.stringify({ rotateThemeDaily: 'yes' }),
      'null',
      '{not json'
    ]) {
      keepStored({ theme: 'sepia', settings })
      expect(launcherTheme()).toBe('sepia')
    }
  })
})

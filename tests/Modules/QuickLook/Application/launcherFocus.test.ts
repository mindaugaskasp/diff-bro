import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { launcherFocus } from '../../../../src/Modules/QuickLook/Application/launcherFocus'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

function mainWindow(isFocused: boolean): {
  readonly isFocusable: boolean[]
  setFocusable: (isFocusable: boolean) => void
  isVisible: () => boolean
  isMinimized: () => boolean
  isDestroyed: () => boolean
  isFocused: () => boolean
} {
  const isFocusable: boolean[] = []
  return {
    isFocusable,
    setFocusable: (isAllowed): void => {
      isFocusable.push(isAllowed)
    },
    isVisible: () => true,
    isMinimized: () => false,
    isDestroyed: () => false,
    isFocused: () => isFocused
  }
}

describe('hiding the launcher on macOS', () => {
  // A click-away onto the main window dismisses the launcher too; parking the
  // window just clicked would take the keyboard from it.
  it('parks nothing when the main window already has the focus', () => {
    const main = mainWindow(true)
    launcherFocus.hide({ launcher: { hide: vi.fn() }, main, platform: 'darwin' })
    vi.advanceTimersByTime(300)
    expect(main.isFocusable).toEqual([])
  })

  it('parks a main window in sight that has not the focus', () => {
    const main = mainWindow(false)
    launcherFocus.hide({ launcher: { hide: vi.fn() }, main, platform: 'darwin' })
    vi.advanceTimersByTime(300)
    expect(main.isFocusable).toEqual([false, true])
  })
})

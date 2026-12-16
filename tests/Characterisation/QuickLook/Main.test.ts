import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type FakeWindow,
  allowMainFocus,
  displayForPoint,
  displayIndexForPoint,
  hideLauncher,
  isCapturingShortcut,
  isMainWindowMissing,
  launcherDiagnostics,
  launcherSize,
  launcherSpaceBehavior,
  placeWindow,
  sayCapturing,
  storedShortcut,
  swapShortcut
} from './mainSubject'

const TWO_DISPLAYS = [
  { bounds: { x: 0, y: 0, width: 1920, height: 1080 } },
  { bounds: { x: 1920, y: 0, width: 1280, height: 800 } }
]
const CARD = { width: 720, height: 480 }

describe('the size of the launcher', () => {
  it('is one card whatever it is doing, and where the display is not known', () => {
    expect([launcherSize({ width: 1920, height: 1080 }), launcherSize(), launcherSize({})]).toEqual(
      [
        { width: 760, height: 480 },
        { width: 760, height: 480 },
        { width: 760, height: 480 }
      ]
    )
  })

  it('leaves air round it on a small display, down to the least that is of use', () => {
    expect([
      launcherSize({ width: 800, height: 520 }),
      launcherSize({ width: 840, height: 560 }),
      launcherSize({ width: 300, height: 200 }),
      launcherSize({ width: 500.4, height: 400.6 })
    ]).toEqual([
      { width: 720, height: 440 },
      { width: 760, height: 480 },
      { width: 420, height: 320 },
      { width: 420, height: 321 }
    ])
  })
})

describe('where the launcher goes', () => {
  it('is the middle across and a little above the middle down', () => {
    expect(placeWindow({ x: 0, y: 0, width: 1920, height: 1080 }, CARD)).toEqual({ x: 600, y: 168 })
    expect(placeWindow({ x: 1920, y: 100, width: 1280, height: 800 }, CARD)).toEqual({
      x: 2200,
      y: 190
    })
    expect(placeWindow({ x: 0, y: 0, width: 1001, height: 1001 }, CARD)).toEqual({ x: 141, y: 146 })
  })

  it('is the corner of the work area for a window larger than it', () => {
    expect(placeWindow({ x: 10, y: 20, width: 400, height: 300 }, CARD)).toEqual({ x: 10, y: 20 })
  })
})

describe('the display under a point', () => {
  it('is the one whose bounds hold it, the right and lower edges left out', () => {
    expect(
      [
        { x: 10, y: 10 },
        { x: 2000, y: 100 },
        { x: 0, y: 0 },
        { x: 1919, y: 1079 },
        { x: 1920, y: 0 },
        { x: 100, y: 1080 },
        { x: -50, y: -50 },
        { x: 100, y: -1 }
      ].map((point) => displayIndexForPoint(TWO_DISPLAYS, point))
    ).toEqual([0, 1, 0, 0, 1, -1, -1, -1])
  })

  it('is none for no point or no displays', () => {
    expect([
      displayIndexForPoint(TWO_DISPLAYS, null),
      displayIndexForPoint(null, { x: 0, y: 0 }),
      displayIndexForPoint([], { x: 0, y: 0 })
    ]).toEqual([-1, -1, -1])
  })

  it('falls back to the first display for a point off every screen, and to none without one', () => {
    expect(displayForPoint(TWO_DISPLAYS, { x: 2000, y: 100 })).toBe(TWO_DISPLAYS[1])
    expect(displayForPoint(TWO_DISPLAYS, { x: -50, y: -50 })).toBe(TWO_DISPLAYS[0])
    expect([displayForPoint([], { x: 0, y: 0 }), displayForPoint(null, { x: 0, y: 0 })]).toEqual([
      null,
      null
    ])
  })
})

describe('whether the app runs with no main window', () => {
  const launcher = { id: 'launcher' }
  const main = { id: 'main' }

  it('does where the launcher, kept warm, is the only window, or there is none', () => {
    expect([
      isMainWindowMissing([launcher], launcher),
      isMainWindowMissing([], launcher),
      isMainWindowMissing([], null),
      isMainWindowMissing(undefined, launcher),
      isMainWindowMissing([null], launcher)
    ]).toEqual([true, true, true, true, true])
  })

  it('does not while a main window is open', () => {
    expect([
      isMainWindowMissing([main], launcher),
      isMainWindowMissing([launcher, main], launcher),
      isMainWindowMissing([main], null)
    ]).toEqual([false, false, false])
  })
})

describe('how the launcher leaves its own Space', () => {
  it('joins every Space above a full-screen app on macOS, and is left alone elsewhere', () => {
    expect(launcherSpaceBehavior('darwin')).toEqual({
      level: 'screen-saver',
      windowType: 'panel',
      visibleOnAllWorkspaces: true,
      visibleOnFullScreen: true,
      skipTransformProcessType: true
    })
    expect(
      ['win32', 'linux', undefined].map((platform) => launcherSpaceBehavior(platform))
    ).toEqual([null, null, null])
  })
})

describe('the line logged when the launcher shows or hides', () => {
  it('says which display the pointer, the main window and the launcher are on', () => {
    expect(
      launcherDiagnostics({
        event: 'reveal',
        displays: TWO_DISPLAYS,
        cursor: { x: 2000, y: 100 },
        main: {
          visible: true,
          minimized: false,
          focused: false,
          bounds: { x: 100, y: 100, width: 800, height: 600 }
        },
        launcher: { x: 2100, y: 200, width: 720, height: 480 }
      })
    ).toBe(
      'event=reveal displays=2 cursorDisplay=1 mainVisible=true mainMinimized=false mainFocused=false mainDisplay=0 launcherDisplay=1'
    )
  })

  it('places a window by its middle, and says so where there is no main window or no place', () => {
    expect(
      launcherDiagnostics({
        event: 'hide',
        displays: TWO_DISPLAYS,
        cursor: { x: 10, y: 10 },
        main: {
          visible: false,
          minimized: true,
          focused: true,
          bounds: { x: 1800, y: 0, width: 400, height: 400 }
        }
      })
    ).toBe(
      'event=hide displays=2 cursorDisplay=0 mainVisible=false mainMinimized=true mainFocused=true mainDisplay=1'
    )
    expect(
      launcherDiagnostics({
        event: 'hide',
        displays: null,
        cursor: { x: 10, y: 10 },
        launcher: null
      })
    ).toBe('event=hide displays=0 cursorDisplay=-1 main=none')
  })
})

const IN_FORCE = 'CommandOrControl+Shift+Space'
const isNeverFree = (): boolean => false
const isBroken = (): boolean => {
  throw new Error('bad accelerator')
}

describe('the global shortcut, swapped for another', () => {
  it('registers the new one first and only then drops the old', () => {
    const order: string[] = []
    const swapped = swapShortcut({
      current: IN_FORCE,
      next: 'Alt+D',
      hasRegistered: (accelerator) => order.push(`register:${accelerator}`) > 0,
      unregister: (accelerator) => void order.push(`unregister:${accelerator}`)
    })
    expect([swapped, order]).toEqual([
      { ok: true, current: 'Alt+D' },
      ['register:Alt+D', `unregister:${IN_FORCE}`]
    ])
  })

  it('keeps the old one where the new is taken, or registering it throws', () => {
    const unregister = vi.fn()
    expect(
      [isNeverFree, isBroken].map((hasRegistered) =>
        swapShortcut({ current: IN_FORCE, next: 'Alt+D', hasRegistered, unregister })
      )
    ).toEqual([
      { ok: false, error: 'unavailable', current: IN_FORCE },
      { ok: false, error: 'unavailable', current: IN_FORCE }
    ])
    expect(unregister).not.toHaveBeenCalled()
  })

  it('refuses what may not be a shortcut without touching what is registered', () => {
    const hasRegistered = vi.fn(() => true)
    const unregister = vi.fn()
    expect(
      [
        'A',
        'Shift',
        'CommandOrControl+A+B',
        'CommandOrControl+',
        '',
        null,
        { toString: (): string => 'Alt+D' }
      ].map((next) => swapShortcut({ current: IN_FORCE, next, hasRegistered, unregister }))
    ).toEqual(Array.from({ length: 7 }, () => ({ ok: false, error: 'invalid', current: IN_FORCE })))
    expect([hasRegistered.mock.calls, unregister.mock.calls]).toEqual([[], []])
  })

  it('does nothing for the one in force already, and has nothing to drop on a first run', () => {
    const hasRegistered = vi.fn(() => true)
    const unregister = vi.fn()
    expect(swapShortcut({ current: IN_FORCE, next: IN_FORCE, hasRegistered, unregister })).toEqual({
      ok: true,
      current: IN_FORCE
    })
    expect(hasRegistered).not.toHaveBeenCalled()
    expect(swapShortcut({ current: null, next: 'Super+K', hasRegistered, unregister })).toEqual({
      ok: true,
      current: 'Super+K'
    })
    expect([hasRegistered.mock.calls, unregister.mock.calls]).toEqual([[['Super+K']], []])
  })
})

describe('the shortcut the settings file holds', () => {
  it('is the one stored, as it is, and the fallback for a file that holds none', () => {
    expect(
      [
        { quickLookShortcut: 'Alt+Shift+D' },
        { quickLookShortcut: 'CommandOrControl+Shift+Space' },
        {},
        undefined,
        null,
        { quickLookShortcut: '   ' },
        { quickLookShortcut: 7 }
      ].map((settings) => storedShortcut(settings, 'Control+Alt+Space'))
    ).toEqual([
      'Alt+Shift+D',
      'CommandOrControl+Shift+Space',
      'Control+Alt+Space',
      'Control+Alt+Space',
      'Control+Alt+Space',
      'Control+Alt+Space',
      'Control+Alt+Space'
    ])
  })
})

const sender = (): { once: (event: string, gone: () => void) => void; destroy: () => void } => {
  const waiting: (() => void)[] = []
  return {
    once: (event, gone): void => {
      if (event === 'destroyed') waiting.push(gone)
    },
    destroy: (): void => {
      for (const gone of waiting) gone()
    }
  }
}

describe('the shortcut while the settings capture a new one', () => {
  it('is held off only while a window says it is capturing', () => {
    expect(isCapturingShortcut()).toBe(false)
    sayCapturing(true, sender())
    expect(isCapturingShortcut()).toBe(true)
    sayCapturing(false, sender())
    expect(isCapturingShortcut()).toBe(false)
  })

  it('answers again once the window that held it off is gone', () => {
    const window = sender()
    sayCapturing(true, window)
    window.destroy()
    expect(isCapturingShortcut()).toBe(false)
  })

  it('is held off by a plain yes and nothing else, for the word comes over IPC', () => {
    for (const stated of ['yes', 1, {}, null]) {
      sayCapturing(stated, sender())
      expect(isCapturingShortcut()).toBe(false)
    }
  })
})

const fakeWindow = (
  over: Partial<FakeWindow> = {}
): FakeWindow & { isHidden: boolean; isFocusable: boolean } => {
  const held = { isHidden: false, isFocusable: true }
  return Object.assign(held, {
    hide: (): void => void Object.assign(held, { isHidden: true }),
    setFocusable: (isFocusable: boolean): void => void Object.assign(held, { isFocusable }),
    isVisible: () => true,
    isMinimized: () => false,
    isDestroyed: () => false,
    ...over
  })
}

describe('hiding the launcher', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps the main window from taking the front on macOS, for a moment', () => {
    const [launcher, main] = [fakeWindow(), fakeWindow()]
    hideLauncher({ launcher, main, platform: 'darwin' })
    expect([launcher.isHidden, main.isFocusable]).toEqual([true, false])
    vi.advanceTimersByTime(299)
    expect(main.isFocusable).toBe(false)
    vi.advanceTimersByTime(1)
    expect(main.isFocusable).toBe(true)
  })

  it('starts the moment again where it is hidden twice', () => {
    const main = fakeWindow()
    hideLauncher({ launcher: fakeWindow(), main, platform: 'darwin' })
    vi.advanceTimersByTime(200)
    hideLauncher({ launcher: fakeWindow(), main, platform: 'darwin' })
    vi.advanceTimersByTime(200)
    expect(main.isFocusable).toBe(false)
    vi.advanceTimersByTime(100)
    expect(main.isFocusable).toBe(true)
  })

  it('leaves the main window alone off macOS, and where it is not in sight', () => {
    const windows = [
      fakeWindow(),
      fakeWindow({ isVisible: () => false }),
      fakeWindow({ isMinimized: () => true })
    ]
    const launcher = fakeWindow()
    hideLauncher({ launcher, main: windows[0] ?? null, platform: 'win32' })
    hideLauncher({ launcher, main: windows[1] ?? null, platform: 'darwin' })
    hideLauncher({ launcher, main: windows[2] ?? null, platform: 'darwin' })
    hideLauncher({ launcher, main: null, platform: 'darwin' })
    hideLauncher({ launcher: null, main: null, platform: 'darwin' })
    expect([launcher.isHidden, ...windows.map((window) => window.isFocusable)]).toEqual([
      true,
      true,
      true,
      true
    ])
  })

  it('does not give the front back to a main window that went away meanwhile', () => {
    const state = { isGone: false }
    const main = fakeWindow({ isDestroyed: () => state.isGone })
    hideLauncher({ launcher: fakeWindow(), main, platform: 'darwin' })
    state.isGone = true
    vi.advanceTimersByTime(300)
    expect(main.isFocusable).toBe(false)
  })

  it('ends the moment early when the main window is to be focused', () => {
    const main = fakeWindow()
    hideLauncher({ launcher: fakeWindow(), main, platform: 'darwin' })
    allowMainFocus(main)
    expect(main.isFocusable).toBe(true)
    main.setFocusable(false)
    vi.advanceTimersByTime(300)
    expect(main.isFocusable).toBe(false)
  })

  it('never touches a window that is gone, or none', () => {
    const gone = fakeWindow({ isDestroyed: () => true })
    gone.setFocusable(false)
    allowMainFocus(gone)
    allowMainFocus(null)
    expect(gone.isFocusable).toBe(false)
  })
})

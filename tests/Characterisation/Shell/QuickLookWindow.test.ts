import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { displayAt } from './fakeElectron'
import { type WindowFake, emit, openWindow, openedWindows, pageOf } from './fakeWindow'
import {
  LOG_NAME,
  type Launch,
  type Shell,
  ask,
  chromeOf,
  askFrom,
  closeShell,
  elapse,
  launchShell,
  launcherOf,
  textAt
} from './shellSubject'

afterEach(closeShell)

function summonLauncher(shell: Shell): WindowFake {
  shell.quickLook.toggleQuickLook()
  const launcher = launcherOf(shell)
  if (!launcher) throw new Error('no quick look window was made')
  return launcher
}

async function summonedOn(launch: Launch = {}): Promise<WindowFake> {
  return summonLauncher(await launchShell(launch))
}

const logOf = (shell: Shell): string => textAt(join(shell.logsFolder, LOG_NAME)) ?? ''

describe('the quick look window', () => {
  it('is a frameless, see-through card, made hidden, on top and out of the taskbar', async () => {
    expect(chromeOf(await summonedOn())).toStrictEqual({
      width: 760,
      height: 480,
      show: false,
      frame: false,
      acceptFirstMouse: true,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true
    })
  })

  it('floats over every Space and full-screen app on macOS, keeping the Dock icon', async () => {
    const launcher = await summonedOn({ platform: 'darwin' })
    expect(chromeOf(launcher)['type']).toBe('panel')
    expect(launcher.steps.slice(0, 2)).toEqual([
      'setAlwaysOnTop true "screen-saver"',
      'setVisibleOnAllWorkspaces true {"visibleOnFullScreen":true,"skipTransformProcessType":true}'
    ])
  })

  it('is the card and a gutter for its shadow where it lets clicks through', async () => {
    for (const platform of ['darwin', 'win32']) {
      const chrome = chromeOf(await summonedOn({ platform }))
      expect([chrome['width'], chrome['height']]).toEqual([800, 520])
    }
  })

  it('is placed, then sized, then takes the pointer, then shown and focused, off macOS', async () => {
    const launcher = await summonedOn({ platform: 'win32' })
    expect(launcher.steps).toEqual([
      'setResizable true',
      'setBounds {"x":320,"y":98,"width":800,"height":520}',
      'setResizable false',
      'setIgnoreMouseEvents false',
      'show',
      'focus'
    ])
    expect(launcher.webContents.messages).toEqual([['quicklook:show']])
  })

  it('hides when it loses the focus', async () => {
    const launcher = await summonedOn()
    emit(launcher, 'blur')
    expect(launcher.isVisible()).toBe(false)
  })

  it('is made once and kept warm between summons', async () => {
    const shell = await launchShell()
    const launcher = summonLauncher(shell)
    shell.quickLook.toggleQuickLook()
    shell.quickLook.toggleQuickLook()
    expect(openedWindows()).toEqual([launcher])
    expect(launcher.isVisible()).toBe(true)
  })

  it('is made again once destroyed', async () => {
    const shell = await launchShell()
    const first = summonLauncher(shell)
    first.destroy()
    shell.quickLook.toggleQuickLook()
    expect(openedWindows()).toHaveLength(2)
    expect(launcherOf(shell)).not.toBe(first)
  })
})

describe('where the quick look window opens', () => {
  it('is the display under the pointer, a card sized to fit it', async () => {
    const shell = await launchShell()
    shell.electron.screen.displays.push(displayAt({ x: 1440, y: 0, width: 600, height: 500 }))
    shell.electron.screen.cursor = { x: 1500, y: 40 }
    expect(summonLauncher(shell).bounds).toEqual({ x: 1480, y: 22, width: 520, height: 420 })
  })

  it('is the primary display when none is listed', async () => {
    const shell = await launchShell()
    shell.electron.screen.displays = []
    shell.electron.screen.primary = displayAt({ x: 100, y: 100, width: 1000, height: 800 })
    expect(summonLauncher(shell).bounds).toEqual({ x: 220, y: 190, width: 760, height: 480 })
  })
})

describe('the local log of each summons and dismissal', () => {
  it('notes where the displays and windows are, with no main window', async () => {
    const shell = await launchShell()
    shell.quickLook.toggleQuickLook()
    shell.quickLook.toggleQuickLook()
    expect(logOf(shell)).toContain(
      [
        '[2026-12-13T12:00:00.000Z] [quicklook] [info] launcher reveal',
        '  context: event=reveal displays=1 cursorDisplay=0 main=none launcherDisplay=0'
      ].join('\n')
    )
    expect(logOf(shell)).toContain(
      [
        '[2026-12-13T12:00:00.000Z] [quicklook] [info] launcher hide',
        '  context: event=hide displays=1 cursorDisplay=0 main=none launcherDisplay=0'
      ].join('\n')
    )
  })

  it('notes whether the main window is showing, minimized and focused', async () => {
    const shell = await launchShell()
    const main = openWindow({})
    main.show()
    main.minimize()
    main.focus()
    shell.quickLook.toggleQuickLook()
    expect(logOf(shell)).toContain(
      'context: event=reveal displays=1 cursorDisplay=0 mainVisible=true mainMinimized=true mainFocused=true mainDisplay=0 launcherDisplay=0'
    )
  })

  it('notes a dismissal with no quick look window made', async () => {
    const shell = await launchShell()
    shell.quickLook.registerQuickLook(() => undefined)
    await ask(shell, 'quicklook:hide')
    expect(logOf(shell)).toContain(
      'launcher hide\n  context: event=hide displays=1 cursorDisplay=0 main=none\n'
    )
  })
})

describe('dismissing the quick look window', () => {
  it('keeps the main window from taking the front for 300 ms on macOS', async () => {
    const shell = await launchShell({ platform: 'darwin' })
    const main = openWindow({})
    main.show()
    shell.quickLook.toggleQuickLook()
    shell.quickLook.toggleQuickLook()
    expect(main.steps.slice(1)).toEqual(['setFocusable false'])
    expect(launcherOf(shell)?.isVisible()).toBe(false)
    elapse(300)
    expect(main.steps.slice(1)).toEqual(['setFocusable false', 'setFocusable true'])
  })

  it('leaves the main window alone elsewhere', async () => {
    const shell = await launchShell({ platform: 'linux' })
    const main = openWindow({})
    main.show()
    shell.quickLook.toggleQuickLook()
    shell.quickLook.toggleQuickLook()
    expect(main.steps).toEqual(['show'])
  })
})

describe('which window is the quick look window', () => {
  it('is the one it shows in, never the main window or none', async () => {
    const shell = await launchShell()
    expect(shell.quickLook.isLauncher(null)).toBe(false)
    expect(shell.quickLook.isLauncher(undefined)).toBe(false)
    const main = openWindow({})
    const launcher = summonLauncher(shell)
    expect(shell.quickLook.isLauncher(launcher)).toBe(true)
    expect(shell.quickLook.isLauncher(main)).toBe(false)
  })
})

describe('destroying the quick look window', () => {
  it('destroys it once and forgets it', async () => {
    const shell = await launchShell()
    const launcher = summonLauncher(shell)
    shell.quickLook.destroyQuickLook()
    shell.quickLook.destroyQuickLook()
    expect(launcher.calls.filter((call) => call === 'destroy')).toEqual(['destroy'])
    expect(shell.quickLook.isLauncher(launcher)).toBe(false)
  })

  it('leaves alone a window already destroyed', async () => {
    const shell = await launchShell()
    const launcher = summonLauncher(shell)
    launcher.destroy()
    shell.quickLook.destroyQuickLook()
    expect(launcher.calls.filter((call) => call === 'destroy')).toEqual(['destroy'])
    expect(shell.quickLook.isLauncher(launcher)).toBe(false)
  })

  it('is a no-op before one was made', async () => {
    const shell = await launchShell()
    shell.quickLook.destroyQuickLook()
    expect(openedWindows()).toEqual([])
  })
})

describe('bringing the main window back', () => {
  it('restores a minimized main window, shows it and focuses it', async () => {
    const shell = await launchShell()
    const main = openWindow({})
    main.minimize()
    expect(shell.quickLook.ensureMainWindow()).toBe(main)
    expect(main.steps).toEqual(['minimize', 'setFocusable true', 'restore', 'show', 'focus'])
    expect(shell.electron.app.focusOptions).toEqual([])
  })

  it('does not restore a window that is not minimized', async () => {
    const shell = await launchShell()
    const main = openWindow({})
    shell.quickLook.ensureMainWindow()
    expect(main.steps).toEqual(['setFocusable true', 'show', 'focus'])
  })

  it('brings the whole app forward on macOS', async () => {
    const shell = await launchShell({ platform: 'darwin' })
    openWindow({})
    shell.quickLook.ensureMainWindow()
    expect(shell.electron.app.focusOptions).toEqual([{ steal: true }])
  })

  it('opens a new main window where there is none, past the quick look window', async () => {
    const shell = await launchShell()
    const launcher = summonLauncher(shell)
    const made: WindowFake[] = []
    shell.quickLook.registerQuickLook(() => made.push(openWindow({})) && made[0])
    const main = shell.quickLook.ensureMainWindow()
    expect(made).toHaveLength(1)
    expect(main).toBe(made[0])
    expect(main?.isFocused()).toBe(true)
    expect(launcher.isVisible()).toBe(true)
  })

  it('is nothing when there is none and nothing to open one', async () => {
    const shell = await launchShell()
    expect(shell.quickLook.ensureMainWindow()).toBeNull()
    shell.quickLook.registerQuickLook(() => null)
    expect(shell.quickLook.ensureMainWindow()).toBeNull()
  })
})

const DEFAULT_SHORTCUT = 'Control+Alt+Space'

async function quickLookShell(launch: Launch = {}): Promise<Shell> {
  const shell = await launchShell(launch)
  shell.quickLook.registerQuickLook(() => undefined)
  return shell
}

describe('the global shortcut at start', () => {
  it('is the platform’s default where none was chosen', async () => {
    expect((await quickLookShell()).electron.shortcuts.asked).toEqual([
      `register ${DEFAULT_SHORTCUT}`
    ])
    expect((await quickLookShell({ platform: 'darwin' })).electron.shortcuts.asked).toEqual([
      'register Alt+Space'
    ])
  })

  // Corrected with the fix: the check refused Control, so the Windows
  // default was never bound and Windows had no summons at all.
  it('is bound on Windows to its own default, Control+Alt+Space', async () => {
    expect((await quickLookShell({ platform: 'win32' })).electron.shortcuts.asked).toEqual([
      'register Control+Alt+Space'
    ])
    const chosen = await quickLookShell({
      platform: 'win32',
      settings: { quickLookShortcut: 'Alt+K' }
    })
    expect(chosen.electron.shortcuts.asked).toEqual(['register Alt+K'])
  })

  it('is the one chosen in Settings', async () => {
    const shell = await quickLookShell({ settings: { quickLookShortcut: 'Alt+K' } })
    expect(shell.electron.shortcuts.asked).toEqual(['register Alt+K'])
  })

  it('is the default when the settings are missing or the choice is not a shortcut', async () => {
    for (const settings of [null, { quickLookShortcut: 'not a key' }, { quickLookShortcut: ' ' }]) {
      const shell = await quickLookShell({ settings })
      expect(shell.electron.shortcuts.asked).toEqual([`register ${DEFAULT_SHORTCUT}`])
    }
  })

  it('falls back to the default when another app holds the one chosen', async () => {
    const shell = await launchShell({ settings: { quickLookShortcut: 'Alt+K' } })
    shell.electron.shortcuts.taken.add('Alt+K')
    shell.quickLook.registerQuickLook(() => undefined)
    expect(shell.electron.shortcuts.asked).toEqual([
      'register Alt+K',
      `register ${DEFAULT_SHORTCUT}`
    ])
  })

  it('summons and dismisses the quick look window', async () => {
    const shell = await quickLookShell()
    shell.electron.shortcuts.bound.get(DEFAULT_SHORTCUT)?.()
    expect(launcherOf(shell)?.isVisible()).toBe(true)
    shell.electron.shortcuts.bound.get(DEFAULT_SHORTCUT)?.()
    expect(launcherOf(shell)?.isVisible()).toBe(false)
  })

  it('is released with every other one as the app quits', async () => {
    const shell = await quickLookShell()
    emit(shell.electron.app, 'will-quit')
    expect(shell.electron.shortcuts.asked.at(-1)).toBe('unregisterAll')
    expect(shell.electron.shortcuts.bound.size).toBe(0)
  })
})

describe('changing the global shortcut', () => {
  it('binds the new one before letting the old one go', async () => {
    const shell = await quickLookShell()
    expect(await ask(shell, 'quicklook:setShortcut', 'Alt+K')).toEqual({ ok: true })
    expect(shell.electron.shortcuts.asked.slice(1)).toEqual([
      'register Alt+K',
      `unregister ${DEFAULT_SHORTCUT}`
    ])
    expect([...shell.electron.shortcuts.bound.keys()]).toEqual(['Alt+K'])
  })

  it('is a no-op for the one already bound', async () => {
    const shell = await quickLookShell()
    expect(await ask(shell, 'quicklook:setShortcut', DEFAULT_SHORTCUT)).toEqual({ ok: true })
    expect(shell.electron.shortcuts.asked).toHaveLength(1)
  })

  it('refuses what is not a shortcut, keeping the old one', async () => {
    const shell = await quickLookShell()
    expect(await ask(shell, 'quicklook:setShortcut', 'nonsense')).toEqual({
      ok: false,
      error: 'invalid'
    })
    expect(shell.electron.shortcuts.asked).toHaveLength(1)
  })

  it('refuses one another app holds, keeping the old one', async () => {
    const shell = await quickLookShell()
    shell.electron.shortcuts.taken.add('Alt+K')
    expect(await ask(shell, 'quicklook:setShortcut', 'Alt+K')).toEqual({
      ok: false,
      error: 'unavailable'
    })
    await ask(shell, 'quicklook:setShortcut', 'Alt+J')
    expect(shell.electron.shortcuts.asked.slice(1)).toEqual([
      'register Alt+K',
      'register Alt+J',
      `unregister ${DEFAULT_SHORTCUT}`
    ])
  })
})

interface Capturing {
  readonly shell: Shell
  readonly press: () => void
  readonly forget: () => void
}

async function capturing(): Promise<Capturing> {
  const shell = await quickLookShell()
  shell.quickLook.registerQuickLookFocusIpc()
  const settings = pageOf()
  await askFrom(settings, shell, 'quicklook:capturing-shortcut', true)
  return {
    shell,
    press: (): void => {
      shell.electron.shortcuts.bound.get(DEFAULT_SHORTCUT)?.()
    },
    forget: (): void => {
      emit(settings, 'destroyed')
    }
  }
}

describe('while Settings captures a new shortcut', () => {
  it('the shortcut does not summon the quick look window', async () => {
    const { shell, press } = await capturing()
    press()
    expect(launcherOf(shell)?.isVisible()).toBe(false)
  })

  it('the shortcut still dismisses a quick look window already up', async () => {
    const { shell, press } = await capturing()
    shell.quickLook.toggleQuickLook()
    press()
    expect(launcherOf(shell)?.isVisible()).toBe(false)
  })

  it('the shortcut works again once the capturing page is gone', async () => {
    const { shell, press, forget } = await capturing()
    forget()
    press()
    expect(launcherOf(shell)?.isVisible()).toBe(true)
  })

  it('the shortcut works again once the page says it stopped', async () => {
    const { shell, press } = await capturing()
    await ask(shell, 'quicklook:capturing-shortcut', false)
    press()
    expect(launcherOf(shell)?.isVisible()).toBe(true)
  })
})

describe('the quick look channels', () => {
  it('toggle the quick look window', async () => {
    const shell = await quickLookShell()
    await ask(shell, 'quicklook:toggle')
    expect(launcherOf(shell)?.isVisible()).toBe(true)
    await ask(shell, 'quicklook:toggle')
    expect(launcherOf(shell)?.isVisible()).toBe(false)
  })

  it('hide it', async () => {
    const shell = await quickLookShell()
    const launcher = summonLauncher(shell)
    await ask(shell, 'quicklook:hide')
    expect(launcher.isVisible()).toBe(false)
  })

  it('hand a chosen result to the main window and bring it forward', async () => {
    const shell = await quickLookShell()
    const main = openWindow({})
    const launcher = summonLauncher(shell)
    await ask(shell, 'quicklook:open', { kind: 'snippet', id: 's1' })
    expect(launcher.isVisible()).toBe(false)
    expect(main.isFocused()).toBe(true)
    expect(main.webContents.messages).toEqual([
      ['quicklook:openInMain', { kind: 'snippet', id: 's1' }]
    ])
  })

  it('wait for a main window still loading before handing it the result', async () => {
    const shell = await quickLookShell()
    const main = openWindow({})
    main.webContents.isBusy = true
    await ask(shell, 'quicklook:open', 'chosen')
    expect(main.webContents.messages).toEqual([])
    emit(main.webContents, 'did-finish-load')
    expect(main.webContents.messages).toEqual([['quicklook:openInMain', 'chosen']])
  })

  it('drop the result when no main window can be had', async () => {
    const shell = await quickLookShell()
    await ask(shell, 'quicklook:open', 'chosen')
    expect(openedWindows()).toEqual([])
  })
})

import { statSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import type { TrayFake } from './fakeElectron'
import { emit, navigationEvent, openWindow } from './fakeWindow'
import {
  type Launch,
  type Shell,
  TRAY_ICON,
  ask,
  clickMenu,
  closeShell,
  launchShell,
  menuLines,
  setSettings,
  trayMenuOf
} from './shellSubject'

afterEach(closeShell)

interface Closed {
  readonly isPrevented: boolean
  readonly isVisible: boolean
}

function closeWindow(shell: Shell): Closed {
  const made = openWindow({})
  made.show()
  shell.tray.attachCloseToTray(made)
  const event = navigationEvent()
  emit(made, 'close', event)
  return { isPrevented: event.isPrevented, isVisible: made.isVisible() }
}

const HIDDEN: Closed = { isPrevented: true, isVisible: false }
const CLOSED: Closed = { isPrevented: false, isVisible: true }

describe('closing the main window', () => {
  it('hides it to the tray on Windows, the setting unset or on', async () => {
    const shell = await launchShell({ platform: 'win32' })
    expect(closeWindow(shell)).toEqual(HIDDEN)
    setSettings({ closeToTray: true })
    expect(closeWindow(shell)).toEqual(HIDDEN)
  })

  it('lets it close when the setting is off, read at the moment of closing', async () => {
    const shell = await launchShell({ platform: 'win32', settings: { closeToTray: false } })
    expect(closeWindow(shell)).toEqual(CLOSED)
    setSettings({})
    expect(closeWindow(shell)).toEqual(HIDDEN)
  })

  it('lets it close once the app is quitting', async () => {
    const shell = await launchShell({ platform: 'win32' })
    shell.tray.markQuitting()
    expect(closeWindow(shell)).toEqual(CLOSED)
  })

  it('lets it close on macOS and Linux', async () => {
    for (const platform of ['darwin', 'linux']) {
      expect(closeWindow(await launchShell({ platform }))).toEqual(CLOSED)
    }
  })
})

interface Counted {
  readonly opened: number
  readonly toggled: number
}

interface Installed {
  readonly shell: Shell
  readonly tray: TrayFake
  readonly counts: () => Counted
}

async function trayShell(launch: Launch = { platform: 'win32' }): Promise<Installed> {
  const shell = await launchShell(launch)
  const counts = { opened: 0, toggled: 0 }
  const tray = shell.tray.installTray({
    openMainWindow: (): void => {
      counts.opened += 1
    },
    toggleQuickLook: (): void => {
      counts.toggled += 1
    }
  })
  if (!tray) throw new Error('no tray')
  return { shell, tray, counts: (): Counted => ({ ...counts }) }
}

const TRAY_ICON_BYTES = statSync(TRAY_ICON).size

describe('the tray', () => {
  it('is Windows only', async () => {
    for (const platform of ['darwin', 'linux']) {
      const shell = await launchShell({ platform })
      expect(shell.tray.installTray({})).toBeNull()
      expect(shell.electron.trays).toEqual([])
    }
  })

  it('shows the tray icon, read from the bundle, under the app’s name', async () => {
    const { tray } = await trayShell()
    expect(tray.image).toEqual({ bytes: TRAY_ICON_BYTES })
    expect(tray.tips).toEqual(['Diff Bro'])
  })

  it('offers Open, Quick look-up and Exit', async () => {
    const { tray } = await trayShell()
    expect(menuLines(trayMenuOf(tray))).toEqual(['Open Diff Bro', 'Quick look-up', '---', 'Exit'])
  })

  it('opens the main window from its menu or a click on the icon', async () => {
    const { tray, counts } = await trayShell()
    await clickMenu(trayMenuOf(tray), 'Open Diff Bro')
    emit(tray, 'click')
    expect(counts()).toEqual({ opened: 2, toggled: 0 })
  })

  it('toggles the quick look window from its menu', async () => {
    const { tray, counts } = await trayShell()
    await clickMenu(trayMenuOf(tray), 'Quick look-up')
    expect(counts()).toEqual({ opened: 0, toggled: 1 })
  })

  it('quits the app from its menu, and a close after that is not hidden', async () => {
    const { shell, tray } = await trayShell()
    await clickMenu(trayMenuOf(tray), 'Exit')
    expect(shell.electron.app.calls).toContain('quit')
    expect(closeWindow(shell)).toEqual(CLOSED)
  })

  it('does nothing for an action it was not given', async () => {
    const shell = await launchShell({ platform: 'win32' })
    const tray = shell.tray.installTray({})
    if (!tray) throw new Error('no tray')
    await clickMenu(trayMenuOf(tray), 'Open Diff Bro')
    emit(tray, 'click')
    expect(shell.electron.app.calls).toEqual(['on will-quit'])
  })

  it('is trayShell once', async () => {
    const { shell } = await trayShell()
    expect(shell.tray.installTray({})).toBeNull()
    expect(shell.electron.trays).toHaveLength(1)
  })

  it('is released as the app quits, and may be trayShell again', async () => {
    const { shell, tray } = await trayShell()
    emit(shell.electron.app, 'will-quit')
    emit(shell.electron.app, 'will-quit')
    expect(tray.isDestroyed).toBe(true)
    shell.tray.refreshTrayMenu()
    expect(tray.menus).toHaveLength(1)
    expect(shell.tray.installTray({})).not.toBeNull()
    expect(shell.electron.trays).toHaveLength(2)
  })

  it('rebuilds its menu when asked', async () => {
    const { shell, tray } = await trayShell()
    shell.tray.refreshTrayMenu()
    expect(tray.menus).toHaveLength(2)
    expect(menuLines(trayMenuOf(tray))).toEqual(['Open Diff Bro', 'Quick look-up', '---', 'Exit'])
  })

  it('has no menu to rebuild where none was trayShell', async () => {
    const shell = await launchShell({ platform: 'win32' })
    shell.tray.refreshTrayMenu()
    expect(shell.electron.stage.menus).toEqual([])
  })
})

const LOGIN_ITEM = { openAtLogin: true, args: ['--hidden'] }

describe('starting at sign-in', () => {
  it('is unsupported off Windows, and nothing is written', async () => {
    for (const platform of ['darwin', 'linux']) {
      const shell = await launchShell({ platform })
      shell.electron.app.loginItemAnswer = { openAtLogin: true }
      expect(shell.tray.setStartAtLogin(true)).toEqual({ ok: false, error: 'unsupported' })
      expect(shell.tray.startAtLogin()).toBe(false)
      expect(shell.electron.app.loginItemWrites).toEqual([])
    }
  })

  it('writes a login item that starts hidden, and says whether the OS took it', async () => {
    const shell = await launchShell({ platform: 'win32' })
    expect(shell.tray.setStartAtLogin(true)).toEqual({ ok: true, openAtLogin: true })
    expect(shell.tray.startAtLogin()).toBe(true)
    expect(shell.tray.setStartAtLogin(false)).toEqual({ ok: true, openAtLogin: false })
    expect(shell.tray.startAtLogin()).toBe(false)
    expect(shell.electron.app.loginItemWrites).toEqual([
      LOGIN_ITEM,
      { ...LOGIN_ITEM, openAtLogin: false }
    ])
  })

  it('counts as on only when the OS says exactly true', async () => {
    const shell = await launchShell({ platform: 'win32' })
    shell.electron.app.loginItemAnswer = { openAtLogin: 'yes' }
    expect(shell.tray.setStartAtLogin(true)).toEqual({ ok: true, openAtLogin: false })
    expect(shell.tray.startAtLogin()).toBe(false)
  })
})

async function trayChannels(platform: string): Promise<Shell> {
  const shell = await launchShell({ platform })
  shell.tray.registerTrayIpc()
  return shell
}

describe('the tray channels', () => {
  it('say whether the platform has a tray', async () => {
    expect(await ask(await trayChannels('win32'), 'tray:supported')).toBe(true)
    expect(await ask(await trayChannels('darwin'), 'tray:supported')).toBe(false)
  })

  it('read and set starting at sign-in', async () => {
    const shell = await trayChannels('win32')
    expect(await ask(shell, 'app:startAtLogin')).toBe(false)
    expect(await ask(shell, 'app:setStartAtLogin', true)).toEqual({ ok: true, openAtLogin: true })
    expect(await ask(shell, 'app:startAtLogin')).toBe(true)
  })

  it('take only a true to turn it on', async () => {
    const shell = await trayChannels('win32')
    for (const asked of ['yes', 1, {}]) {
      expect(await ask(shell, 'app:setStartAtLogin', asked)).toEqual({
        ok: true,
        openAtLogin: false
      })
    }
    expect(shell.electron.app.loginItemWrites).toEqual([
      { ...LOGIN_ITEM, openAtLogin: false },
      { ...LOGIN_ITEM, openAtLogin: false },
      { ...LOGIN_ITEM, openAtLogin: false }
    ])
  })
})

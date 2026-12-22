import { afterEach, describe, expect, it } from 'vitest'
import { emit, openedWindows } from './fakeWindow'
import { chromeOf, closeShell, launchShell } from './shellSubject'

afterEach(closeShell)

const CHROME = {
  show: true,
  width: 1400,
  height: 900,
  x: undefined,
  y: undefined,
  resizable: true,
  minWidth: 1120,
  minHeight: 640,
  backgroundColor: '#0d1117'
}

const ICON = /resources[/\\]icon\.png/

interface Chrome {
  readonly chrome: object
  readonly icon: unknown
}

async function chromeOn(platform: string): Promise<Chrome> {
  const shell = await launchShell({ platform })
  const made = shell.window.createWindow()
  const { icon } = made.options
  return { chrome: chromeOf(made, 'icon'), icon }
}

describe('the main window’s chrome', () => {
  it('is 1400 by 900 where nothing was saved, with the app icon and an auto-hidden menu bar on Linux', async () => {
    const { chrome, icon } = await chromeOn('linux')
    expect(chrome).toStrictEqual({ ...CHROME, autoHideMenuBar: true })
    expect(icon).toMatch(ICON)
  })

  it('carries the same icon and auto-hidden menu bar on Windows', async () => {
    const { chrome, icon } = await chromeOn('win32')
    expect(chrome).toStrictEqual({ ...CHROME, autoHideMenuBar: true })
    expect(icon).toMatch(ICON)
  })

  it('has no icon and keeps the native menu bar on macOS', async () => {
    const { chrome, icon } = await chromeOn('darwin')
    expect(chrome).toStrictEqual({ ...CHROME, autoHideMenuBar: false })
    expect(icon).toBeUndefined()
  })

  it('hides the menu bar outright off macOS, its accelerators still installed', async () => {
    for (const platform of ['linux', 'win32']) {
      const shell = await launchShell({ platform })
      expect(shell.window.createWindow().steps).toContain('setMenuBarVisibility false')
    }
    const mac = await launchShell({ platform: 'darwin' })
    expect(mac.window.createWindow().calls).not.toContain('setMenuBarVisibility')
  })

  it('is made hidden for a launch at sign-in', async () => {
    const shell = await launchShell()
    expect(shell.window.createWindow({ show: false }).options).toMatchObject({ show: false })
    expect(shell.window.createWindow({}).options).toMatchObject({ show: true })
  })

  it('is the window it hands back', async () => {
    const shell = await launchShell()
    const made = shell.window.createWindow()
    expect(openedWindows()).toEqual([made])
  })
})

describe('the main window’s zoom', () => {
  it('is pinned at 1, and put back every time Chromium changes it', async () => {
    const shell = await launchShell()
    const page = shell.window.createWindow().webContents
    expect(page.sent).toEqual(['zoom factor'])
    emit(page, 'dom-ready')
    expect(page.sent).toEqual(['zoom factor', 'zoom limits'])
    emit(page, 'zoom-changed', {}, 'in')
    emit(page, 'zoom-changed', {}, 'out')
    expect(page.sent).toEqual(['zoom factor', 'zoom limits', 'zoom factor', 'zoom factor'])
  })
})

interface Pointed {
  readonly isEditable: boolean
  readonly selectionText?: string
}

const FLAGS = { canCut: true, canCopy: false, canPaste: true }

async function rightClick(pointed: Pointed): Promise<{ menus: unknown[]; window: unknown }> {
  const shell = await launchShell()
  const made = shell.window.createWindow()
  emit(made.webContents, 'context-menu', {}, { editFlags: FLAGS, ...pointed })
  return { menus: shell.electron.stage.popups, window: made }
}

describe('the right-click menu', () => {
  it('offers cut, copy and paste in a field, each as the field allows, then select all', async () => {
    const { menus, window } = await rightClick({ isEditable: true, selectionText: '' })
    expect(menus).toEqual([
      {
        template: [
          { role: 'cut', enabled: true },
          { role: 'copy', enabled: false },
          { role: 'paste', enabled: true },
          { type: 'separator' },
          { role: 'selectAll' }
        ],
        options: { window }
      }
    ])
  })

  it('offers copy and select all over selected text outside a field', async () => {
    const { menus, window } = await rightClick({ isEditable: false, selectionText: ' hi ' })
    expect(menus).toEqual([
      {
        template: [{ role: 'copy', enabled: false }, { type: 'separator' }, { role: 'selectAll' }],
        options: { window }
      }
    ])
  })

  it('shows nothing where nothing is selected and nothing is editable', async () => {
    for (const selectionText of ['', '  \n ', undefined]) {
      const pointed = selectionText === undefined ? {} : { selectionText }
      expect((await rightClick({ isEditable: false, ...pointed })).menus).toEqual([])
    }
  })
})

describe('full screen', () => {
  it('is told to the page as the window enters and leaves it', async () => {
    const shell = await launchShell()
    const made = shell.window.createWindow()
    emit(made, 'leave-full-screen')
    made.setFullScreen()
    emit(made, 'enter-full-screen')
    expect(made.webContents.messages.filter(([channel]) => channel !== 'menu:action')).toEqual([
      ['window:fullscreen', false],
      ['window:fullscreen', true]
    ])
  })
})

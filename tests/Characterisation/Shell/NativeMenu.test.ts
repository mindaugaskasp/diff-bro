import { afterEach, describe, expect, it } from 'vitest'
import { openWindow, openedWindows } from './fakeWindow'
import {
  type Launch,
  type Shell,
  ask,
  askSync,
  clickMenu,
  closeShell,
  installedMenu,
  launchShell,
  launcherOf,
  menuActions,
  menuLines,
  trayMenuOf
} from './shellSubject'

afterEach(closeShell)

const FILE = [
  'File',
  'File ▸ Open Left… [CmdOrCtrl+1]',
  'File ▸ Open Right… [CmdOrCtrl+2]',
  'File ▸ Open File as Snippet… [CmdOrCtrl+O]',
  'File ▸ ---',
  'File ▸ Save… [CmdOrCtrl+S]',
  'File ▸ Share… [CmdOrCtrl+E]',
  'File ▸ Import',
  'File ▸ Import ▸ Shared Diff… [CmdOrCtrl+I]',
  'File ▸ Import ▸ Snippets…',
  'File ▸ Export',
  'File ▸ Export ▸ Diff as HTML…',
  'File ▸ Export ▸ Diff as Image…',
  'File ▸ Export ▸ Snippet as File… [CmdOrCtrl+Alt+S]',
  'File ▸ Export ▸ All Snippets…',
  'File ▸ ---',
  'File ▸ New Comparison [CmdOrCtrl+Shift+T]',
  'File ▸ New Snippet',
  'File ▸ Close Comparison [CmdOrCtrl+Shift+W]',
  'File ▸ ---',
  'File ▸ Settings… [CmdOrCtrl+,]',
  'File ▸ ---',
  'File ▸ Exit'
]

const EDIT = [
  'Edit',
  'Edit ▸ Swap Sides [CmdOrCtrl+Shift+S]',
  'Edit ▸ Copy',
  'Edit ▸ Copy ▸ Diff as Patch [CmdOrCtrl+Shift+C]',
  'Edit ▸ Copy ▸ Diff as File [CmdOrCtrl+Shift+F]',
  'Edit ▸ Copy ▸ Left Side [CmdOrCtrl+Shift+1]',
  'Edit ▸ Copy ▸ Right Side [CmdOrCtrl+Shift+2]',
  'Edit ▸ Apply Patch…',
  'Edit ▸ ---',
  'Edit ▸ Next Change [F7]',
  'Edit ▸ Previous Change [Shift+F7]',
  'Edit ▸ ---',
  'Edit ▸ Paste Mode [CmdOrCtrl+T]'
]

const VIEW = [
  'View',
  'View ▸ Command Palette… [CmdOrCtrl+Shift+P]',
  'View ▸ Hide Sidebar [CmdOrCtrl+B]',
  'View ▸ ---',
  'View ▸ Display',
  'View ▸ Display ▸ Structure View [CmdOrCtrl+Shift+D]',
  'View ▸ Display ▸ Split View [CmdOrCtrl+\\]',
  'View ▸ Display ▸ Ignore Whitespace',
  'View ▸ Display ▸ Focus on Changes',
  'View ▸ Switch to Dark Theme [CmdOrCtrl+D]',
  'View ▸ Presentation Mode [F5]',
  'View ▸ ---',
  'View ▸ Quick Look-up',
  'View ▸ Merge Conflicts… [CmdOrCtrl+Shift+K]',
  'View ▸ Notifications [undefined]',
  'View ▸ ---',
  'View ▸ Zoom',
  'View ▸ Zoom ▸ Zoom In [CmdOrCtrl+=]',
  'View ▸ Zoom ▸ Zoom Out [CmdOrCtrl+-]',
  'View ▸ Zoom ▸ Reset Zoom [CmdOrCtrl+0]'
]

const SECURITY_AND_TOOLS = [
  'Security',
  'Security ▸ My Key',
  'Security ▸ My Key ▸ Share My Public Key…',
  'Security ▸ My Key ▸ Replace My Key…',
  'Security ▸ Add Trusted Key…',
  'Security ▸ ---',
  'Security ▸ Configuration',
  'Security ▸ Configuration ▸ Back Up…',
  'Security ▸ Configuration ▸ Restore…',
  'Tools',
  'Tools ▸ Search Tools…',
  'Tools ▸ ---',
  'Tools ▸ Encode',
  'Tools ▸ Encode ▸ Base64 [CmdOrCtrl+Shift+B]',
  'Tools ▸ Encode ▸ URL',
  'Tools ▸ Format',
  'Tools ▸ Format ▸ JSON [CmdOrCtrl+Shift+J]',
  'Tools ▸ Format ▸ XML [CmdOrCtrl+Shift+M]',
  'Tools ▸ Format ▸ Lines [CmdOrCtrl+Shift+R]',
  'Tools ▸ Generate',
  'Tools ▸ Generate ▸ UUID [CmdOrCtrl+Shift+U]',
  'Tools ▸ Generate ▸ Epoch',
  'Tools ▸ Generate ▸ Checksum',
  'Tools ▸ Inspect',
  'Tools ▸ Inspect ▸ JWT',
  'Tools ▸ Inspect ▸ Regex',
  'Tools ▸ Secure & Apply',
  'Tools ▸ Secure & Apply ▸ Encrypt [CmdOrCtrl+Shift+X]'
]

const HELP = [
  '(help) Help',
  '(help) Help ▸ Diff Bro v9.9.9 (off)',
  '(help) Help ▸ ---',
  '(help) Help ▸ Keyboard Shortcuts',
  '(help) Help ▸ Tours…',
  '(help) Help ▸ Terminal Commands & Setup…',
  '(help) Help ▸ ---',
  '(help) Help ▸ Report an Issue…'
]

const MAC_EDITING = [
  'Edit ▸ (undo)',
  'Edit ▸ (redo)',
  'Edit ▸ ---',
  'Edit ▸ (cut)',
  'Edit ▸ (copy)',
  'Edit ▸ (paste)',
  'Edit ▸ (selectAll)',
  'Edit ▸ ---'
]

async function installedLines(launch: Launch): Promise<string[]> {
  const shell = await launchShell(launch)
  shell.menu.installMenu()
  return menuLines(installedMenu(shell))
}

describe('the native menu’s rows', () => {
  it('are File, Edit, View, Security, Tools and Help on Windows and Linux', async () => {
    for (const platform of ['win32', 'linux']) {
      expect(await installedLines({ platform })).toEqual([
        ...FILE,
        ...EDIT,
        ...VIEW,
        ...SECURITY_AND_TOOLS,
        ...HELP
      ])
    }
  })

  it('lead with the app menu on macOS, with Close above Exit and the editing roles in Edit', async () => {
    expect(await installedLines({ platform: 'darwin' })).toEqual([
      '(appMenu)',
      ...FILE.slice(0, -1),
      'File ▸ (close)',
      'File ▸ Exit',
      EDIT[0],
      ...MAC_EDITING,
      ...EDIT.slice(1),
      ...VIEW,
      ...SECURITY_AND_TOOLS,
      ...HELP
    ])
  })

  it('end View with DevTools in a dev run, and name the dev version under Help', async () => {
    expect(await installedLines({ isPackaged: false })).toEqual([
      ...FILE,
      ...EDIT,
      ...VIEW,
      'View ▸ ---',
      'View ▸ (toggleDevTools)',
      ...SECURITY_AND_TOOLS,
      ...HELP.map((line) => line.replace('v9.9.9', 'v9.9.9-dev'))
    ])
  })

  it('are built once and installed as the application menu', async () => {
    const shell = await launchShell()
    shell.menu.installMenu()
    expect(shell.electron.stage.installed).toHaveLength(1)
    expect(shell.electron.stage.installed[0]).toBe(shell.electron.stage.menus[0])
  })
})

const ACTIONS = [
  ['File ▸ Open Left…', 'open-left'],
  ['File ▸ Open Right…', 'open-right'],
  ['File ▸ Open File as Snippet…', 'open-file-as-snippet'],
  ['File ▸ Save…', 'save'],
  ['File ▸ Share…', 'share-current'],
  ['File ▸ Import ▸ Shared Diff…', 'import-shared'],
  ['File ▸ Import ▸ Snippets…', 'import-snippets'],
  ['File ▸ Export ▸ Diff as HTML…', 'export-html'],
  ['File ▸ Export ▸ Diff as Image…', 'export-image'],
  ['File ▸ Export ▸ Snippet as File…', 'save-snippet-as-file'],
  ['File ▸ Export ▸ All Snippets…', 'export-snippets'],
  ['File ▸ New Comparison', 'tab-new'],
  ['File ▸ New Snippet', 'open-new-snippet'],
  ['File ▸ Close Comparison', 'tab-close'],
  ['File ▸ Settings…', 'settings'],
  ['Edit ▸ Swap Sides', 'swap'],
  ['Edit ▸ Copy ▸ Diff as Patch', 'copy-diff'],
  ['Edit ▸ Apply Patch…', 'apply-patch'],
  ['Edit ▸ Next Change', 'next-change'],
  ['Edit ▸ Previous Change', 'previous-change'],
  ['Edit ▸ Paste Mode', 'toggle-paste'],
  ['View ▸ Command Palette…', 'command-palette'],
  ['View ▸ Hide Sidebar', 'toggle-sidebar'],
  ['View ▸ Display ▸ Structure View', 'toggle-structure'],
  ['View ▸ Display ▸ Split View', 'toggle-split'],
  ['View ▸ Display ▸ Ignore Whitespace', 'toggle-whitespace'],
  ['View ▸ Display ▸ Focus on Changes', 'toggle-focus'],
  ['View ▸ Switch to Dark Theme', 'toggle-theme'],
  ['View ▸ Presentation Mode', 'toggle-presentation'],
  ['View ▸ Merge Conflicts…', 'merge-conflicts'],
  ['View ▸ Notifications', 'notifications'],
  ['View ▸ Zoom ▸ Zoom In', 'zoom-in'],
  ['View ▸ Zoom ▸ Zoom Out', 'zoom-out'],
  ['View ▸ Zoom ▸ Reset Zoom', 'zoom-reset'],
  ['(help) Help ▸ Keyboard Shortcuts', 'shortcuts'],
  ['(help) Help ▸ Tours…', 'settings-tours'],
  ['(help) Help ▸ Terminal Commands & Setup…', 'settings-cli']
] as const

async function menuShell(launch: Launch = {}): Promise<Shell> {
  const shell = await launchShell(launch)
  shell.menu.installMenu()
  return shell
}

describe('a menu row', () => {
  it.each(ACTIONS)('%s sends %s to the main window', async (path, action) => {
    const shell = await menuShell()
    openWindow({})
    await clickMenu(installedMenu(shell), path)
    expect(menuActions()).toEqual([`0 ${action}`])
  })

  it('goes to the focused window', async () => {
    const shell = await menuShell()
    openWindow({})
    openWindow({}).focus()
    await clickMenu(installedMenu(shell), 'File ▸ Save…')
    expect(menuActions()).toEqual(['1 save'])
  })

  it('goes past the quick look window to the main window behind it', async () => {
    const shell = await menuShell()
    openWindow({})
    await clickMenu(installedMenu(shell), 'View ▸ Quick Look-up')
    expect(launcherOf(shell)?.isFocused()).toBe(true)
    await clickMenu(installedMenu(shell), 'File ▸ Save…')
    expect(menuActions()).toEqual(['0 save'])
  })

  it('is dropped when the quick look window is the only one', async () => {
    const shell = await menuShell()
    await clickMenu(installedMenu(shell), 'View ▸ Quick Look-up')
    await clickMenu(installedMenu(shell), 'File ▸ Save…')
    expect(openedWindows()).toHaveLength(1)
    expect(menuActions()).toEqual([])
  })

  it('is dropped when there is no window at all', async () => {
    const shell = await menuShell()
    await clickMenu(installedMenu(shell), 'File ▸ Save…')
    expect(menuActions()).toEqual([])
  })
})

describe('the rows that act in main', () => {
  it('Quick Look-up shows the quick look window, and hides it again', async () => {
    const shell = await menuShell()
    await clickMenu(installedMenu(shell), 'View ▸ Quick Look-up')
    expect(launcherOf(shell)?.isVisible()).toBe(true)
    await clickMenu(installedMenu(shell), 'View ▸ Quick Look-up')
    expect(launcherOf(shell)?.isVisible()).toBe(false)
    expect(menuActions()).toEqual([])
  })

  it('Exit quits the app outright', async () => {
    const shell = await menuShell()
    openWindow({})
    await clickMenu(installedMenu(shell), 'File ▸ Exit')
    expect(shell.electron.app.calls).toEqual(['quit'])
    expect(menuActions()).toEqual([])
  })
})

describe('the app channels', () => {
  it('quit the app', async () => {
    const shell = await launchShell()
    shell.menu.registerMenuIpc()
    await ask(shell, 'app:quit')
    expect(shell.electron.app.calls).toEqual(['quit'])
  })

  it('answer the version synchronously', async () => {
    const shell = await launchShell()
    shell.menu.registerMenuIpc()
    expect(await askSync(shell, 'app:version')).toBe('9.9.9')
  })

  it('say whether the build is packaged', async () => {
    for (const isPackaged of [true, false]) {
      const shell = await launchShell({ isPackaged })
      shell.menu.registerMenuIpc()
      expect(await ask(shell, 'app:isPackaged')).toBe(isPackaged)
    }
  })
})

describe('the View rows that follow the window', () => {
  it('name what choosing them will do, each time the window says what it shows', async () => {
    const shell = await launchShell()
    shell.menu.registerMenuIpc()
    await ask(shell, 'app:noteMenuView', { isSidebarHidden: true, isDarkGround: true })
    expect(menuLines(installedMenu(shell))).toEqual(
      expect.arrayContaining([
        'View ▸ Show Sidebar [CmdOrCtrl+B]',
        'View ▸ Switch to Light Theme [CmdOrCtrl+D]'
      ])
    )
    await ask(shell, 'app:noteMenuView', { isSidebarHidden: false, isDarkGround: false })
    expect(menuLines(installedMenu(shell))).toEqual(
      expect.arrayContaining([
        'View ▸ Hide Sidebar [CmdOrCtrl+B]',
        'View ▸ Switch to Dark Theme [CmdOrCtrl+D]'
      ])
    )
  })

  it('leave the menu alone for a view that is not two yes-or-no answers', async () => {
    const shell = await launchShell()
    shell.menu.registerMenuIpc()
    await expect(ask(shell, 'app:noteMenuView', { isSidebarHidden: 'yes' })).rejects.toThrow(
      'bad-request'
    )
    expect(shell.electron.stage.installed).toHaveLength(0)
  })

  it('show the Quick Look-up keys once the shortcut is bound', async () => {
    const shell = await launchShell()
    shell.quickLook.registerQuickLook(() => undefined)
    expect(menuLines(installedMenu(shell))).toContain('View ▸ Quick Look-up [Control+Alt+Space]')
  })
})

describe('a language change', () => {
  it('rebuilds the menu in the language chosen, and back', async () => {
    const shell = await launchShell()
    shell.menu.registerMenuIpc()
    await ask(shell, 'app:setLocale', 'en-XA')
    expect(menuLines(installedMenu(shell))[0]).toBe('[Ƒĩłé ·ø]')
    await ask(shell, 'app:setLocale', 'en')
    expect(menuLines(installedMenu(shell))[0]).toBe('File')
  })

  it('falls back to English for a language the build does not ship', async () => {
    const shell = await launchShell()
    shell.menu.registerMenuIpc()
    await ask(shell, 'app:setLocale', 'en-XA')
    await ask(shell, 'app:setLocale', 'xx')
    expect(menuLines(installedMenu(shell))[0]).toBe('File')
  })

  it('rebuilds the tray’s menu too', async () => {
    const shell = await launchShell({ platform: 'win32' })
    shell.menu.registerMenuIpc()
    const tray = shell.tray.installTray({
      openMainWindow: (): void => undefined,
      toggleQuickLook: (): void => undefined
    })
    if (!tray) throw new Error('no tray')
    await ask(shell, 'app:setLocale', 'en-XA')
    expect(tray.menus).toHaveLength(2)
    expect(menuLines(trayMenuOf(tray))[0]).toBe('[Ōƥéń Đĩƒƒ Ɓřō ·øé·ø]')
  })
})

const LEAVES =
  'Diff Bro itself stays offline. This opens your web browser (which does connect to the internet) at:\n\nhttps://github.com/mindaugaskasp/diff-bro/issues/new'
const YOU_SUBMIT = '\n\nYou review and submit the issue yourself; nothing is sent from the app.'

const confirmedDetail = (shell: Shell): unknown =>
  shell.electron.stage.confirmations.at(-1)?.options.detail

describe('Report an Issue', () => {
  it('confirms from the Help menu with where it goes and who submits it', async () => {
    const shell = await menuShell()
    await clickMenu(installedMenu(shell), '(help) Help ▸ Report an Issue…')
    expect(confirmedDetail(shell)).toBe(`${LEAVES}${YOU_SUBMIT}`)
  })

  it('shows the title a page prefilled between the two', async () => {
    const shell = await launchShell()
    shell.menu.registerMenuIpc()
    await ask(shell, 'app:reportIssue', { title: 'boom' })
    expect(confirmedDetail(shell)).toBe(`${LEAVES}\n\nPrefilled title:\n\nboom${YOU_SUBMIT}`)
  })

  it('fills in the version and the platform', async () => {
    const shell = await menuShell()
    shell.electron.stage.pressed = 1
    await clickMenu(installedMenu(shell), '(help) Help ▸ Report an Issue…')
    const body = new URL(shell.electron.stage.opened[0] ?? '').searchParams.get('body')
    expect(body).toContain(`- Diff Bro 9.9.9\n- linux ${process.arch}\n`)
  })
})

describe('the macOS dictation and emoji switches', () => {
  it('are written as booleans', async () => {
    const shell = await menuShell({ platform: 'darwin' })
    expect(shell.electron.stage.userDefaultTypes).toEqual([
      'NSDisabledDictationMenuItem:boolean',
      'NSDisabledCharacterPaletteMenuItem:boolean'
    ])
  })
})

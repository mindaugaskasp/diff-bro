import { afterEach, describe, expect, it, vi } from 'vitest'
import { MENU_MAP, menuPaths } from '../../../menuMap.fixture'

const built: { template: readonly Readonly<Record<string, unknown>>[] } = { template: [] }

vi.mock('electron', () => ({
  app: { isPackaged: true, ['getVersion']: (): string => '0.0.0-test' },
  BrowserWindow: { ['getFocusedWindow']: (): null => null, ['getAllWindows']: (): [] => [] },
  Menu: {
    buildFromTemplate: (template: readonly Readonly<Record<string, unknown>>[]): object => {
      built.template = template
      return {}
    },
    setApplicationMenu: (): void => undefined
  },
  systemPreferences: { setUserDefault: (): void => undefined }
}))

const { installMenu } = await import('../../../../src/App/MainProcess/AppMenu/installMenu')
const { MENU_LOOK } = await import('../../../../src/App/MainProcess/AppMenu/menuLook')

// The OS's own rows: macOS adds the clipboard roles to Edit, so the map holds on every platform.
const OS_ROLES = new Set([
  'appMenu',
  'close',
  'quit',
  'toggleDevTools',
  'undo',
  'redo',
  'cut',
  'copy',
  'paste',
  'selectAll'
])

const isNotACommand = (node: Readonly<Record<string, unknown>>): boolean =>
  node['type'] === 'separator' || OS_ROLES.has(String(node['role'])) || node['enabled'] === false

describe('the native application menu', () => {
  it('is the approved menu map, row for row', () => {
    installMenu()
    expect(menuPaths(built.template, 'submenu', isNotACommand)).toEqual(MENU_MAP)
  })
})

type MenuNode = Readonly<Record<string, unknown>>

const isRowList = (rows: unknown): rows is readonly MenuNode[] => Array.isArray(rows)

const viewRows = (): readonly MenuNode[] => {
  installMenu()
  const rows = built.template.find((menu) => menu['label'] === 'View')?.['submenu']
  if (!isRowList(rows)) throw new Error('no View menu')
  return rows
}

const viewLabels = (): unknown[] => viewRows().map((row) => row['label'])

describe('the View rows that follow the window', () => {
  afterEach(() => {
    MENU_LOOK.noteView({ isSidebarHidden: false, isDarkGround: false })
    MENU_LOOK.noteQuickLookKeys(null)
  })

  it('offer to show a hidden sidebar and to leave a dark theme', () => {
    MENU_LOOK.noteView({ isSidebarHidden: true, isDarkGround: true })
    expect(viewLabels()).toEqual(expect.arrayContaining(['Show Sidebar', 'Switch to Light Theme']))
    expect(viewLabels()).not.toEqual(expect.arrayContaining(['Hide Sidebar']))
  })

  it('offer to hide a shown sidebar and to leave a light theme', () => {
    expect(viewLabels()).toEqual(expect.arrayContaining(['Hide Sidebar', 'Switch to Dark Theme']))
  })

  it('show the Quick Look-up keys without binding them a second time', () => {
    MENU_LOOK.noteQuickLookKeys('Alt+Space')
    const row = viewRows().find((candidate) => candidate['label'] === 'Quick Look-up')
    expect([row?.['accelerator'], row?.['registerAccelerator']]).toEqual(['Alt+Space', false])
  })

  it('show no keys while the shortcut is bound to nothing', () => {
    const row = viewRows().find((candidate) => candidate['label'] === 'Quick Look-up')
    expect(row && 'accelerator' in row).toBe(false)
  })

  it('keep what the window said when the keys change, and the keys when the window speaks', () => {
    MENU_LOOK.noteView({ isSidebarHidden: true, isDarkGround: false })
    MENU_LOOK.noteQuickLookKeys('Alt+Space')
    MENU_LOOK.noteView({ isSidebarHidden: true, isDarkGround: true })
    expect(MENU_LOOK.current()).toEqual({
      isSidebarHidden: true,
      isDarkGround: true,
      quickLookKeys: 'Alt+Space'
    })
  })
})

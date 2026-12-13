import { describe, expect, it, vi } from 'vitest'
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

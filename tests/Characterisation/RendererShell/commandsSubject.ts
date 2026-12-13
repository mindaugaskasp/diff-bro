// The one file that knows where the renderer's command surface lives: the
// window's chrome store, the command registry and the launches main forwards,
// the in-app menus, the palette's flat list and the composable that hands the
// registry its stores. The suites beside it are frozen through the
// conversion; only these bindings move.
import * as commands from '../../../src/renderer/src/utils/commands.js'
import { buildMenus as legacyMenus } from '../../../src/renderer/src/menus.js'
import { flattenCommands as legacyFlatten } from '../../../src/renderer/src/utils/commandPalette.js'
import { useCommands as legacyUseCommands } from '../../../src/renderer/src/composables/useCommands.js'
import * as ui from '../../../src/renderer/src/stores/uiStore.js'

type Loose = (...given: readonly unknown[]) => unknown
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

export const MOVED_ROW_MS: number = ui.MOVED_ROW_MS
export const SIDEBAR_NOTICE_MS: number = ui.SIDEBAR_NOTICE_MS

export interface UiShelf {
  sidebarNotice: string
  textTool: string | null
  ['showCryptDialog']: boolean
  ['showSettingsDialog']: boolean
  ['showShortcutsDialog']: boolean
  ['showCommandPalette']: boolean
  paletteScope: string
  mermaidView: { name: string; code: string; theme: string } | null
  rowColorMenu: unknown
  sidebarQuery: string
  sidebarTags: string[]
  diffZoom: number
  lastSnippetFill: unknown
  ['prefillFillDates']: boolean
  snippetSaveRequest: number
  ['presenting']: boolean
  ['wasFullScreen']: boolean
  lastCreatedRowId: string | null
  lastMovedRowId: string | null
  settingsTab: string | null
  readonly hasOpenDialog: boolean
  showSidebarNotice: (text: string) => void
  togglePresenting: () => Promise<void>
  enterPresenting: () => Promise<void>
  exitPresenting: () => Promise<void>
  openSettings: (tab?: string | null) => void
  markMovedRow: (id: string) => void
  markNewRow: (id: string, panel?: string) => void
  clearNewRow: (id: string) => void
  requestSnippetSave: () => void
  zoomDiff: (direction: number) => void
  openMermaid: (name: string, code: string, theme?: string) => void
  closeMermaid: () => void
  openToolsPalette: () => void
}

export const uiShelf = (): UiShelf => ui.useUiStore() as unknown as UiShelf

export interface MenuEntry {
  readonly id?: string
  readonly label?: string
  readonly keys?: string
  readonly run?: () => void
  readonly items?: readonly MenuEntry[]
  readonly ['sep']?: boolean
  readonly ['devOnly']?: boolean
  readonly ['paletteHidden']?: boolean
  readonly ['info']?: boolean
}

export interface PaletteCommand {
  readonly name: string
  readonly group: string
  readonly keys: string
  readonly run: () => void
}

export const buildMenus = (dispatch: (action: string) => void): readonly MenuEntry[] =>
  run(legacyMenus, dispatch)

export const flattenCommands = (menus: unknown): readonly PaletteCommand[] =>
  run(legacyFlatten, menus)

export const commandActions = (): readonly string[] => run(commands.commandActions)

// A launch or a command, run against whatever stores the case hands over.
export const runCommand = (action: string, stores: object): unknown =>
  run(commands.runCommand, action, stores)
export const runCliCommand = (command: unknown, stores: object): unknown =>
  run(commands.runCliCommand, command, stores)

export interface CommandRunner {
  readonly run: (action: string) => unknown
  readonly runFromMenu: (action: string) => unknown
  readonly runCli: (command: unknown) => unknown
}

export const useCommands = (): CommandRunner => run(legacyUseCommands)

// A preload whose every member is a function that records its own name.
export function silentBridge(appVersion: string, called: string[] = []): void {
  const held = { appVersion }
  const bridge = new Proxy(held, {
    get: (target, name): unknown =>
      (Reflect.get(target, name) as unknown) ??
      ((): void => {
        called.push(String(name))
      })
  })
  Reflect.set(window, 'api', bridge)
}

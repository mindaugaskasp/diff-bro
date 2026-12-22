// The one file that knows where the renderer's command surface lives: the
// window's chrome store, the command registry and the launches main forwards,
// the in-app menus, the palette's flat list and the composable that hands the
// registry its stores. The suites beside it are frozen through the
// conversion; only these bindings move.
import type { AppMenuSection } from '../../../src/App/RendererProcess/AppMenu/AppMenuEntry'
import { buildMenus as ownMenus } from '../../../src/App/RendererProcess/AppMenu/buildMenus'
import { commandActions as ownActions } from '../../../src/App/RendererProcess/Command/commandActions'
import type { CommandStores } from '../../../src/App/RendererProcess/Command/CommandStores'
import { flattenCommands as ownFlatten } from '../../../src/App/RendererProcess/Command/flattenCommands'
import { MOVED_ROW_MS as OWN_MOVED_MS } from '../../../src/App/RendererProcess/Window/movedRowMs'
import { runCliCommand as ownRunCli } from '../../../src/App/RendererProcess/Cli/runCliCommand'
import { runCommand as ownRun } from '../../../src/App/RendererProcess/Command/runCommand'
import { SIDEBAR_NOTICE_MS as OWN_NOTICE_MS } from '../../../src/App/RendererProcess/Window/sidebarNoticeMs'
import { useCommands as ownUseCommands } from '../../../src/App/RendererProcess/Command/useCommands'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'

export const MOVED_ROW_MS: number = OWN_MOVED_MS
export const SIDEBAR_NOTICE_MS: number = OWN_NOTICE_MS

export interface UiShelf {
  sidebarNotice: string
  textTool: string | null
  ['showCryptDialog']: boolean
  ['showSettingsDialog']: boolean
  ['showShortcutsDialog']: boolean
  ['showCommandPalette']: boolean
  paletteScope: string
  mermaidView: { name: string; code: string; theme: string } | null
  rowMenu: unknown
  sidebarQuery: string
  sidebarTags: string[]
  diffZoom: number
  outputZoom: number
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
  zoomOutput: (direction: number) => void
  openMermaid: (name: string, code: string, theme?: string) => void
  closeMermaid: () => void
  openToolsPalette: () => void
}

export const uiShelf = (): UiShelf => useUiStore()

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

// The window at rest: its sidebar shown, a light theme, the default binding.
const LOOK_AT_REST = {
  isSidebarHidden: false,
  isDarkGround: false,
  quickLookKeys: 'Ctrl+Alt+Space'
}

export const buildMenus = (dispatch: (action: string) => void): readonly MenuEntry[] =>
  ownMenus(dispatch, LOOK_AT_REST)

// The cases hand over loosely shaped trees, as the old palette took them.
export const flattenCommands = (menus: unknown): readonly PaletteCommand[] =>
  ownFlatten(menus as readonly AppMenuSection[] | null | undefined)

export const commandActions = (): readonly string[] => ownActions()

// A launch or a command, run against whatever stores the case hands over.
export const runCommand = (action: string, stores: object): unknown => {
  ownRun(action, stores as CommandStores)
  return undefined
}
export const runCliCommand = (command: unknown, stores: object): unknown =>
  ownRunCli(command, stores as CommandStores)

export interface CommandRunner {
  readonly run: (action: string) => unknown
  readonly runFromMenu: (action: string) => unknown
  readonly runCli: (command: unknown) => unknown
}

export const useCommands = (): CommandRunner => ownUseCommands()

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

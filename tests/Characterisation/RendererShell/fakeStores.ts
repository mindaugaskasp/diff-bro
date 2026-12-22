// Stand-ins for every store the command registry is handed, shaped like the
// live bundle: a handler that reaches for the wrong store throws only when it
// runs. Each keeps Pinia's $patch, which writes the fields it is given.
import { vi } from 'vitest'

type FakeStore = Record<string, unknown>
export type FakeStores = Record<string, FakeStore>

const patchable = {
  $patch(this: object, partial: object): void {
    for (const [key, next] of Object.entries(partial)) Reflect.set(this, key, next)
  }
}

interface ComparisonView {
  isReady: boolean
  mode: string
  comparableKind: string
  isSideBySide: boolean
}

function fakeComparison(): FakeStore {
  return {
    ...patchable,
    unsaved: true,
    structure: true,
    ready: true,
    mode: 'files',
    kind: 'text',
    savedDiff: false,
    left: null,
    right: null,
    renderSideBySide: true,
    semanticView: false,
    ignoreTrimWhitespace: false,
    diagramFocus: false,
    showSaveDialog: false,
    blockedFiles: [],
    cliBlocked: null,
    hasUnsavedWork(this: { ['unsaved']: boolean }): boolean {
      return this.unsaved
    },
    canCompareStructure(this: { ['structure']: boolean }): boolean {
      return this.structure
    },
    isReady(this: { ['ready']: boolean }): boolean {
      return this.ready
    },
    comparableKind(this: { kind: string }): string {
      return this.kind
    },
    isSavedDiff(this: { ['savedDiff']: boolean }): boolean {
      return this.savedDiff
    },
    view(this: {
      ['ready']: boolean
      mode: string
      kind: string
      ['renderSideBySide']: boolean
    }): ComparisonView {
      return {
        isReady: this.ready,
        mode: this.mode,
        comparableKind: this.kind,
        isSideBySide: this.renderSideBySide
      }
    },
    pick: vi.fn(),
    swap: vi.fn(),
    clear: vi.fn(),
    copyDiff: vi.fn(),
    copyDiffAsFile: vi.fn(),
    copySide: vi.fn(),
    patchedSides: vi.fn(),
    exportDiff: vi.fn(),
    importSnippets: vi.fn(),
    togglePasteMode: vi.fn(),
    compareWithText: vi.fn(),
    stepChange: vi.fn(),
    saveClipboardSnippet: vi.fn(),
    receive: vi.fn(),
    showNotice: vi.fn()
  }
}

export function fakeStores(): FakeStores {
  return {
    diff: fakeComparison(),
    lan: { ...patchable, toggleBell: vi.fn() },
    tabs: {
      ...patchable,
      activeTab: null,
      activeId: 'tab-1',
      open: vi.fn(),
      newTab: vi.fn(),
      showStart: vi.fn(),
      newUntitledTab: vi.fn(),
      step: vi.fn(),
      requestActiveClose: vi.fn(),
      canHost: vi.fn(() => true),
      markActiveTransient: vi.fn(),
      markActiveOpenWith: vi.fn(),
      openSnippet: vi.fn(),
      tabs: []
    },
    settings: {
      ...patchable,
      sidebarCollapsed: false,
      setSidebarCollapsed: vi.fn(),
      noteToolUsed: vi.fn(),
      toggleTheme: vi.fn()
    },
    ui: {
      ...patchable,
      textTool: null,
      showCryptDialog: false,
      showShortcutsDialog: false,
      showCommandPalette: false,
      paletteScope: 'tools',
      presenting: false,
      zoomDiff: vi.fn(),
      openToolsPalette: vi.fn(),
      openSettings: vi.fn(),
      togglePresenting: vi.fn(),
      requestSnippetSave: vi.fn()
    },
    snippets: {
      ...patchable,
      editingSnippet: null,
      pendingExport: null,
      startNewSnippetFrom: vi.fn(),
      create: vi.fn(),
      askExport(this: { pendingExport: unknown }, pending: unknown): void {
        this.pendingExport = pending
      }
    },
    share: {
      ...patchable,
      shareCurrent: vi.fn(),
      importShared: vi.fn(),
      addKey: vi.fn(),
      openKeysPanel: vi.fn(),
      openKeyDialog: vi.fn(),
      openRotate: vi.fn()
    },
    imageExport: { ...patchable, exportCurrent: vi.fn() },
    configBackup: { ...patchable, open: vi.fn(), pendingPath: null },
    merge: { ...patchable, begin: vi.fn() },
    conflicts: { ...patchable, isLive: false, show: vi.fn(), begin: vi.fn() },
    openWith: { ...patchable, ask: vi.fn() }
  }
}

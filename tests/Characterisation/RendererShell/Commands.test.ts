import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { TOOLS } from '../../../src/Modules/TextTools/renderer'
import { blankSnapshot } from '../../../src/Modules/Tabs/renderer'
import {
  buildMenus,
  commandActions,
  flattenCommands,
  runCommand,
  silentBridge,
  uiShelf
} from './commandsSubject'
import { type FakeStores, fakeStores } from './fakeStores'

const routes = vi.hoisted(() => {
  const given: unknown[] = []
  return { openFileAsSnippet: vi.fn(), openFromCli: vi.fn(), saveTabAsFile: vi.fn(), given }
})
vi.mock('../../../src/App/RendererProcess/Comparison/openRouteFor', () => ({
  ['openRouteFor']: (stores: unknown): object => {
    routes.given.push(stores)
    return { openFileAsSnippet: routes.openFileAsSnippet, openFromCli: routes.openFromCli }
  }
}))
vi.mock('../../../src/App/RendererProcess/Clipboard/saveTabAsFile', () => ({
  ['saveTabAsFile']: routes.saveTabAsFile
}))

let stores: FakeStores

beforeAll(() => {
  silentBridge('0.0.0-test')
})
beforeEach(() => {
  setActivePinia(createPinia())
  stores = fakeStores()
  routes.given.length = 0
  vi.clearAllMocks()
})

const fieldOf = (store: string, field: string): unknown => stores[store]?.[field]

describe('the registry covers every surface that dispatches into it', () => {
  it('resolves every action the menu bar and the palette offer', () => {
    const dispatched: string[] = []
    for (const command of flattenCommands(buildMenus((action) => dispatched.push(action))))
      command.run()
    expect(dispatched.length).toBeGreaterThan(20)
    expect(dispatched.filter((action) => !commandActions().includes(action))).toEqual([])
  })

  it('resolves every tool action from the shelf and the rail', () => {
    const actions = TOOLS.map((tool) => tool.action)
    expect(actions.filter((action) => !commandActions().includes(action))).toEqual([])
  })

  it('names its actions for a caller to check against', () => {
    expect(commandActions()).toContain('open-left')
    expect(new Set(commandActions()).size).toBe(commandActions().length)
    expect(commandActions()).toHaveLength(62)
  })

  it('runs every action without reaching for a store it was not given', async () => {
    for (const action of commandActions()) {
      await expect(Promise.resolve(runCommand(action, fakeStores())), action).resolves.not.toThrow()
    }
  })

  it('ignores an unknown action rather than throwing', () => {
    expect(() => runCommand('no-such-command', stores)).not.toThrow()
    expect(fieldOf('settings', 'noteToolUsed')).not.toHaveBeenCalled()
  })
})

describe('an action that calls one store', () => {
  const calls: [string, string, string, unknown[]][] = [
    ['open-left', 'diff', 'pick', ['left']],
    ['open-right', 'diff', 'pick', ['right']],
    ['share-current', 'share', 'shareCurrent', []],
    ['swap', 'diff', 'swap', []],
    ['copy-diff', 'diff', 'copyDiff', []],
    ['copy-diff-file', 'diff', 'copyDiffAsFile', []],
    ['copy-left', 'diff', 'copySide', ['left']],
    ['copy-right', 'diff', 'copySide', ['right']],
    ['export-html', 'diff', 'exportDiff', []],
    ['export-image', 'imageExport', 'exportCurrent', []],
    ['tab-new', 'tabs', 'newUntitledTab', []],
    ['tab-next', 'tabs', 'step', [1]],
    ['tab-prev', 'tabs', 'step', [-1]],
    ['tab-close', 'tabs', 'requestActiveClose', []],
    ['import-snippets', 'diff', 'importSnippets', []],
    ['compare-with-text', 'diff', 'compareWithText', []],
    ['notifications', 'lan', 'toggleBell', []],
    ['toggle-theme', 'settings', 'toggleTheme', []],
    ['zoom-in', 'ui', 'zoomDiff', [1]],
    ['zoom-out', 'ui', 'zoomDiff', [-1]],
    ['zoom-reset', 'ui', 'zoomDiff', [0]],
    ['import-shared', 'share', 'importShared', []],
    ['export-pubkey', 'share', 'openKeyDialog', []],
    ['rotate-key', 'share', 'openRotate', []],
    ['copy-pubkey', 'share', 'openKeyDialog', []],
    ['add-trusted-key', 'share', 'addKey', []],
    ['manage-keys', 'share', 'openKeysPanel', []],
    ['config-backup', 'configBackup', 'open', ['backup']],
    ['config-restore', 'configBackup', 'open', ['restore']],
    ['settings', 'ui', 'openSettings', []],
    ['settings-cli', 'ui', 'openSettings', ['cli']],
    ['settings-tours', 'ui', 'openSettings', ['tours']]
  ]

  it.each(calls)('%s calls %s.%s', (...[action, store, method, given]) => {
    runCommand(action, stores)
    expect(fieldOf(store, method)).toHaveBeenCalledOnce()
    expect(fieldOf(store, method)).toHaveBeenCalledWith(...given)
  })
})

describe('an action that opens something', () => {
  it('opens each tool panel, and counts it as used whichever surface opened it', () => {
    const panels = TOOLS.filter((tool) => tool.action.startsWith('tools-') && tool.id !== 'crypt')
    expect(panels.length).toBeGreaterThan(5)
    for (const tool of panels) {
      const own = fakeStores()
      runCommand(tool.action, own)
      expect(own['ui']?.['textTool'], tool.action).toBe(tool.id)
      expect(own['settings']?.['noteToolUsed']).toHaveBeenCalledWith(tool.id)
    }
  })

  it('opens Encrypt/Decrypt as its own dialog', () => {
    runCommand('tools-crypt', stores)
    expect(fieldOf('ui', 'showCryptDialog')).toBe(true)
    expect(fieldOf('ui', 'textTool')).toBeNull()
    expect(fieldOf('settings', 'noteToolUsed')).toHaveBeenCalledWith('crypt')
  })

  it('does not count a command that is not a tool', () => {
    runCommand('swap', stores)
    expect(fieldOf('settings', 'noteToolUsed')).not.toHaveBeenCalled()
  })

  it('counts a tool tile that runs a comparison command', () => {
    runCommand('apply-patch', stores)
    expect(fieldOf('settings', 'noteToolUsed')).toHaveBeenCalledWith(
      TOOLS.find((tool) => tool.action === 'apply-patch')?.id
    )
  })

  it('opens the shortcuts dialog', () => {
    runCommand('shortcuts', stores)
    expect(fieldOf('ui', 'showShortcutsDialog')).toBe(true)
  })

  it('opens the palette at full scope', () => {
    runCommand('command-palette', stores)
    expect(fieldOf('ui', 'paletteScope')).toBe('all')
    expect(fieldOf('ui', 'showCommandPalette')).toBe(true)
  })

  it('opens the palette on its tools alone, counting no tool as used', () => {
    const shell = uiShelf()
    runCommand('tools-palette', { ...stores, ui: shell })
    expect([shell.paletteScope, shell.showCommandPalette]).toEqual(['tools', true])
    expect(fieldOf('settings', 'noteToolUsed')).not.toHaveBeenCalled()
  })

  it('reopens the real palette at full scope after a tools-scoped one', () => {
    const shell = uiShelf()
    shell.openToolsPalette()
    expect(shell.paletteScope).toBe('tools')
    runCommand('command-palette', { ...stores, ui: shell })
    expect(shell.paletteScope).toBe('all')
    expect(shell.showCommandPalette).toBe(true)
  })

  it('asks the snippet store for a new snippet', () => {
    runCommand('open-new-snippet', stores)
    expect(fieldOf('snippets', 'editingSnippet')).toEqual({ id: null })
  })

  it('asks for every snippet to be exported', () => {
    runCommand('export-snippets', stores)
    expect(fieldOf('snippets', 'pendingExport')).toEqual({ all: true })
  })

  it('saves the active tab as a file', () => {
    runCommand('save-snippet-as-file', stores)
    expect(routes.saveTabAsFile).toHaveBeenCalledWith('tab-1')
  })

  it('opens a file as a snippet through the open route of these stores', () => {
    runCommand('open-file-as-snippet', stores)
    expect(routes.openFileAsSnippet).toHaveBeenCalledOnce()
    expect(routes.given).toEqual([
      { diff: stores['diff'], tabs: stores['tabs'], openWith: stores['openWith'] }
    ])
  })
})

describe('save', () => {
  it('goes to the snippet in front, not the comparison behind it', () => {
    Reflect.set(stores['tabs'] ?? {}, 'activeTab', { kind: 'snippet', snippet: { id: 'x' } })
    runCommand('save', stores)
    expect(fieldOf('ui', 'requestSnippetSave')).toHaveBeenCalled()
    expect(fieldOf('diff', 'showSaveDialog')).toBe(false)
  })

  it('opens the save dialog for a comparison with unsaved work', () => {
    runCommand('save', stores)
    expect(fieldOf('diff', 'showSaveDialog')).toBe(true)
    expect(fieldOf('ui', 'requestSnippetSave')).not.toHaveBeenCalled()
  })

  it('does nothing for a comparison with nothing to save', () => {
    Reflect.set(stores['diff'] ?? {}, 'unsaved', false)
    runCommand('save', stores)
    expect(fieldOf('diff', 'showSaveDialog')).toBe(false)
  })
})

describe('apply patch', () => {
  it('opens the patched sides in a new tab', async () => {
    const sides = { left: { name: 'a' }, right: { name: 'b' } }
    Reflect.set(
      stores['diff'] ?? {},
      'patchedSides',
      vi.fn(async () => Promise.resolve(sides))
    )
    runCommand('apply-patch', stores)
    await vi.waitFor(() => {
      expect(fieldOf('tabs', 'open')).toHaveBeenCalledWith({ ...blankSnapshot(), ...sides })
    })
  })

  it('opens nothing when there was nothing to patch', async () => {
    Reflect.set(
      stores['diff'] ?? {},
      'patchedSides',
      vi.fn(async () => Promise.resolve(null))
    )
    runCommand('apply-patch', stores)
    await new Promise((settle) => setTimeout(settle))
    expect(fieldOf('diff', 'patchedSides')).toHaveBeenCalledOnce()
    expect(fieldOf('tabs', 'open')).not.toHaveBeenCalled()
  })
})

describe('guards a hidden control would not enforce', () => {
  it('switches input mode only off a saved diff', () => {
    runCommand('toggle-paste', stores)
    expect(fieldOf('diff', 'togglePasteMode')).toHaveBeenCalledOnce()
    const saved = fakeStores()
    Reflect.set(saved['diff'] ?? {}, 'savedDiff', true)
    runCommand('toggle-paste', saved)
    expect(saved['diff']?.['togglePasteMode']).not.toHaveBeenCalled()
  })

  it('flips the sidebar either way', () => {
    runCommand('toggle-sidebar', stores)
    expect(fieldOf('settings', 'setSidebarCollapsed')).toHaveBeenCalledWith(true)
    const collapsed = fakeStores()
    Reflect.set(collapsed['settings'] ?? {}, 'sidebarCollapsed', true)
    runCommand('toggle-sidebar', collapsed)
    expect(collapsed['settings']?.['setSidebarCollapsed']).toHaveBeenCalledWith(false)
  })

  it('presents a ready comparison or a snippet, never an empty pane', () => {
    runCommand('toggle-presentation', stores)
    expect(fieldOf('ui', 'togglePresenting')).toHaveBeenCalledOnce()

    const empty = fakeStores()
    Reflect.set(empty['diff'] ?? {}, 'ready', false)
    runCommand('toggle-presentation', empty)
    expect(empty['ui']?.['togglePresenting']).not.toHaveBeenCalled()

    const onSnippet = fakeStores()
    Reflect.set(onSnippet['diff'] ?? {}, 'ready', false)
    Reflect.set(onSnippet['tabs'] ?? {}, 'activeTab', { kind: 'snippet' })
    runCommand('toggle-presentation', onSnippet)
    expect(onSnippet['ui']?.['togglePresenting']).toHaveBeenCalledOnce()
  })

  it('always lets a presentation end, whatever is on screen', () => {
    Reflect.set(stores['diff'] ?? {}, 'ready', false)
    Reflect.set(stores['ui'] ?? {}, 'presenting', true)
    runCommand('toggle-presentation', stores)
    expect(fieldOf('ui', 'togglePresenting')).toHaveBeenCalledOnce()
  })

  it('flips split view for a text diff and a diagram, both ways', () => {
    for (const kind of ['text', 'diagram']) {
      const own = fakeStores()
      Reflect.set(own['diff'] ?? {}, 'kind', kind)
      runCommand('toggle-split', own)
      expect(own['diff']?.['renderSideBySide'], kind).toBe(false)
      runCommand('toggle-split', own)
      expect(own['diff']?.['renderSideBySide'], kind).toBe(true)
    }
  })

  it('leaves split view alone where nothing reads it', () => {
    for (const kind of ['spreadsheet', 'tree', 'streamed']) {
      const own = fakeStores()
      Reflect.set(own['diff'] ?? {}, 'kind', kind)
      runCommand('toggle-split', own)
      expect(own['diff']?.['renderSideBySide'], kind).toBe(true)
    }
    Reflect.set(stores['diff'] ?? {}, 'mode', 'paste')
    runCommand('toggle-split', stores)
    expect(fieldOf('diff', 'renderSideBySide')).toBe(true)
  })

  it('flips the structure view only where structure can be compared', () => {
    runCommand('toggle-structure', stores)
    expect(fieldOf('diff', 'semanticView')).toBe(true)
    runCommand('toggle-structure', stores)
    expect(fieldOf('diff', 'semanticView')).toBe(false)
    Reflect.set(stores['diff'] ?? {}, 'structure', false)
    runCommand('toggle-structure', stores)
    expect(fieldOf('diff', 'semanticView')).toBe(false)
  })

  it('flips whitespace only for a settled text diff', () => {
    runCommand('toggle-whitespace', stores)
    expect(fieldOf('diff', 'ignoreTrimWhitespace')).toBe(true)
    runCommand('toggle-whitespace', stores)
    expect(fieldOf('diff', 'ignoreTrimWhitespace')).toBe(false)
    Reflect.set(stores['diff'] ?? {}, 'kind', 'diagram')
    runCommand('toggle-whitespace', stores)
    expect(fieldOf('diff', 'ignoreTrimWhitespace')).toBe(false)
  })

  it('steps through the changes of a settled text diff, either way', () => {
    runCommand('next-change', stores)
    runCommand('previous-change', stores)
    expect(fieldOf('diff', 'stepChange')).toHaveBeenNthCalledWith(1, 1)
    expect(fieldOf('diff', 'stepChange')).toHaveBeenNthCalledWith(2, -1)
  })

  it('steps through the changes of a tree, a diagram and a grid alike', () => {
    for (const kind of ['tree', 'diagram', 'spreadsheet']) {
      Reflect.set(stores['diff'] ?? {}, 'kind', kind)
      runCommand('next-change', stores)
    }
    expect(fieldOf('diff', 'stepChange')).toHaveBeenCalledTimes(3)
  })

  it('steps through no changes of a streamed comparison, or under the merge view', () => {
    Reflect.set(stores['diff'] ?? {}, 'kind', 'streamed')
    runCommand('next-change', stores)
    Reflect.set(stores['diff'] ?? {}, 'kind', 'text')
    Reflect.set(stores['merge'] ?? {}, 'isOpen', true)
    runCommand('previous-change', stores)
    expect(fieldOf('diff', 'stepChange')).not.toHaveBeenCalled()
  })

  it('flips focus only on a diagram', () => {
    runCommand('toggle-focus', stores)
    expect(fieldOf('diff', 'diagramFocus')).toBe(false)
    Reflect.set(stores['diff'] ?? {}, 'kind', 'diagram')
    runCommand('toggle-focus', stores)
    expect(fieldOf('diff', 'diagramFocus')).toBe(true)
    runCommand('toggle-focus', stores)
    expect(fieldOf('diff', 'diagramFocus')).toBe(false)
  })

  it('shows the merge walk only while git is walking', () => {
    runCommand('merge-conflicts', stores)
    expect(fieldOf('conflicts', 'show')).not.toHaveBeenCalled()
    Reflect.set(stores['conflicts'] ?? {}, 'isLive', true)
    runCommand('merge-conflicts', stores)
    expect(fieldOf('conflicts', 'show')).toHaveBeenCalledOnce()
  })
})

import { type Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { OPEN_DIALOG_COUNT } from '../../../src/Shared/Ui/Dialog/openDialogCount'
import { ZOOM_DEFAULT, steppedZoom } from '../../../src/Modules/Comparison/renderer'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { MOVED_ROW_MS, SIDEBAR_NOTICE_MS, uiShelf } from './commandsSubject'

let isFull: boolean
let isFullScreen: Mock<() => Promise<unknown>>
let setFullScreen: Mock<(isOn: boolean) => Promise<boolean>>

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  OPEN_DIALOG_COUNT.value = 0
  isFull = false
  isFullScreen = vi.fn(async () => Promise.resolve(isFull))
  setFullScreen = vi.fn(async (isOn: boolean) => {
    isFull = isOn
    return Promise.resolve(isFull)
  })
  Reflect.set(window, 'api', { isFullScreen, setFullScreen })
})
afterEach(() => {
  vi.useRealTimers()
  OPEN_DIALOG_COUNT.value = 0
  Reflect.deleteProperty(window, 'api')
})

describe('the window chrome at rest', () => {
  it('starts with nothing open, nothing marked and the comparison at its own zoom', () => {
    const shell = uiShelf()
    expect({
      sidebarNotice: shell.sidebarNotice,
      textTool: shell.textTool,
      showCryptDialog: shell.showCryptDialog,
      showSettingsDialog: shell.showSettingsDialog,
      showShortcutsDialog: shell.showShortcutsDialog,
      showCommandPalette: shell.showCommandPalette,
      paletteScope: shell.paletteScope,
      mermaidView: shell.mermaidView,
      rowColorMenu: shell.rowColorMenu,
      sidebarQuery: shell.sidebarQuery,
      sidebarTags: shell.sidebarTags,
      diffZoom: shell.diffZoom,
      lastSnippetFill: shell.lastSnippetFill,
      prefillFillDates: shell.prefillFillDates,
      snippetSaveRequest: shell.snippetSaveRequest,
      presenting: shell.presenting,
      wasFullScreen: shell.wasFullScreen,
      lastCreatedRowId: shell.lastCreatedRowId,
      lastMovedRowId: shell.lastMovedRowId,
      settingsTab: shell.settingsTab,
      hasOpenDialog: shell.hasOpenDialog
    }).toEqual({
      sidebarNotice: '',
      textTool: null,
      showCryptDialog: false,
      showSettingsDialog: false,
      showShortcutsDialog: false,
      showCommandPalette: false,
      paletteScope: 'all',
      mermaidView: null,
      rowColorMenu: null,
      sidebarQuery: '',
      sidebarTags: [],
      diffZoom: ZOOM_DEFAULT,
      lastSnippetFill: null,
      prefillFillDates: false,
      snippetSaveRequest: 0,
      presenting: false,
      wasFullScreen: false,
      lastCreatedRowId: null,
      lastMovedRowId: null,
      settingsTab: null,
      hasOpenDialog: false
    })
  })
})

describe('whether a dialog is open', () => {
  it('counts every dialog shell, however many are stacked', () => {
    const shell = uiShelf()
    OPEN_DIALOG_COUNT.value = 2
    OPEN_DIALOG_COUNT.value -= 1
    expect(shell.hasOpenDialog).toBe(true)
    OPEN_DIALOG_COUNT.value -= 1
    expect(shell.hasOpenDialog).toBe(false)
  })

  it('counts the palette and the diagram viewer, which are not dialog shells', () => {
    const shell = uiShelf()
    shell.showCommandPalette = true
    expect(shell.hasOpenDialog).toBe(true)
    shell.showCommandPalette = false
    shell.openMermaid('Flow', 'graph TD;')
    expect(shell.hasOpenDialog).toBe(true)
    shell.closeMermaid()
    expect(shell.hasOpenDialog).toBe(false)
  })
})

describe('the diagram viewer', () => {
  it('opens with the diagram it was given and no ground of its own', () => {
    const shell = uiShelf()
    shell.openMermaid('Flow', 'graph TD; a-->b')
    expect(shell.mermaidView).toEqual({ name: 'Flow', code: 'graph TD; a-->b', theme: '' })
  })

  it('carries a ground over from the editor preview', () => {
    const shell = uiShelf()
    shell.openMermaid('Flow', 'graph TD;', 'dark')
    expect(shell.mermaidView?.theme).toBe('dark')
  })

  it('closing clears it rather than leaving stale code behind', () => {
    const shell = uiShelf()
    shell.openMermaid('Flow', 'graph TD;')
    shell.closeMermaid()
    expect(shell.mermaidView).toBeNull()
  })
})

describe('the palette and Settings', () => {
  it('opens the palette narrowed to tools', () => {
    const shell = uiShelf()
    shell.openToolsPalette()
    expect(shell.showCommandPalette).toBe(true)
    expect(shell.paletteScope).toBe('tools')
  })

  it('opens Settings on its default page, or the page asked for', () => {
    const shell = uiShelf()
    shell.openSettings('cli')
    expect(shell.showSettingsDialog).toBe(true)
    expect(shell.settingsTab).toBe('cli')
    shell.openSettings()
    expect(shell.settingsTab).toBeNull()
  })
})

function zoomAfterRelaunch(kept: string): number {
  localStorage.setItem('diffbro.zoom', kept)
  setActivePinia(createPinia())
  return uiShelf().diffZoom
}

function outputZoomAfterRelaunch(kept: string): number {
  localStorage.setItem('diffbro.outputZoom', kept)
  setActivePinia(createPinia())
  return uiShelf().outputZoom
}

describe('the comparison zoom and the snippet save', () => {
  it('steps the zoom the way the comparison steps it', () => {
    const shell = uiShelf()
    shell.zoomDiff(1)
    expect(shell.diffZoom).toBe(steppedZoom(ZOOM_DEFAULT, 1))
    shell.zoomDiff(1)
    expect(shell.diffZoom).toBe(steppedZoom(steppedZoom(ZOOM_DEFAULT, 1), 1))
    shell.zoomDiff(0)
    expect(shell.diffZoom).toBe(steppedZoom(shell.diffZoom, 0))
  })

  it('keeps each step for the next launch, the reset with it', () => {
    const shell = uiShelf()
    shell.zoomDiff(1)
    expect(localStorage.getItem('diffbro.zoom')).toBe(
      JSON.stringify({ level: steppedZoom(ZOOM_DEFAULT, 1) })
    )
    shell.zoomDiff(0)
    expect(localStorage.getItem('diffbro.zoom')).toBe(JSON.stringify({ level: ZOOM_DEFAULT }))
  })

  it('comes back at the kept zoom, held to the ladder, and unzoomed from a corrupt one', () => {
    expect(zoomAfterRelaunch('{"level":1.5}')).toBe(1.5)
    expect(zoomAfterRelaunch('{"level":40}')).toBe(3)
    expect(zoomAfterRelaunch('{"level":')).toBe(ZOOM_DEFAULT)
  })

  it('steps the output pane on the same ladder, apart from the document', () => {
    const shell = uiShelf()
    shell.zoomOutput(1)
    shell.zoomOutput(1)
    expect(shell.outputZoom).toBe(steppedZoom(steppedZoom(ZOOM_DEFAULT, 1), 1))
    expect(shell.diffZoom).toBe(ZOOM_DEFAULT)
    shell.zoomOutput(0)
    expect(shell.outputZoom).toBe(ZOOM_DEFAULT)
  })

  it('keeps the output pane zoom in its own file, the reset with it', () => {
    const shell = uiShelf()
    shell.zoomOutput(-1)
    expect(localStorage.getItem('diffbro.outputZoom')).toBe(
      JSON.stringify({ level: steppedZoom(ZOOM_DEFAULT, -1) })
    )
    expect(localStorage.getItem('diffbro.zoom')).toBeNull()
    shell.zoomOutput(0)
    expect(localStorage.getItem('diffbro.outputZoom')).toBe(JSON.stringify({ level: ZOOM_DEFAULT }))
  })

  it('comes back at the kept output pane zoom, held to the ladder', () => {
    expect(outputZoomAfterRelaunch('{"level":1.5}')).toBe(1.5)
    expect(outputZoomAfterRelaunch('{"level":40}')).toBe(3)
    expect(outputZoomAfterRelaunch('{"level":')).toBe(ZOOM_DEFAULT)
  })

  it('counts each request to save the snippet in front', () => {
    const shell = uiShelf()
    shell.requestSnippetSave()
    shell.requestSnippetSave()
    expect(shell.snippetSaveRequest).toBe(2)
  })
})

describe('the row a reorder just moved', () => {
  it('marks it, and clears itself after the wash', () => {
    vi.useFakeTimers()
    const shell = uiShelf()
    shell.markMovedRow('row-1')
    expect(shell.lastMovedRowId).toBe('row-1')
    vi.advanceTimersByTime(MOVED_ROW_MS - 1)
    expect(shell.lastMovedRowId).toBe('row-1')
    vi.advanceTimersByTime(1)
    expect(shell.lastMovedRowId).toBeNull()
    expect(MOVED_ROW_MS).toBe(4000)
  })

  it('a second move retimes the wash rather than stacking two', () => {
    vi.useFakeTimers()
    const shell = uiShelf()
    shell.markMovedRow('row-1')
    vi.advanceTimersByTime(MOVED_ROW_MS - 100)
    shell.markMovedRow('row-2')
    vi.advanceTimersByTime(200)
    expect(shell.lastMovedRowId).toBe('row-2')
    vi.advanceTimersByTime(MOVED_ROW_MS)
    expect(shell.lastMovedRowId).toBeNull()
  })

  it('leaves a row moved since by other means alone when the wash ends', () => {
    vi.useFakeTimers()
    const shell = uiShelf()
    shell.markMovedRow('row-1')
    shell.lastMovedRowId = 'row-9'
    vi.advanceTimersByTime(MOVED_ROW_MS)
    expect(shell.lastMovedRowId).toBe('row-9')
  })

  it('does not claim a moved row is a new one', () => {
    const shell = uiShelf()
    shell.markMovedRow('row-1')
    expect(shell.lastCreatedRowId).toBeNull()
  })
})

describe('a newly created row', () => {
  it('opens the sidebar panel that holds it', () => {
    const settings = useSettingsStore()
    uiShelf().markNewRow('s1', 'snippets')
    expect(settings.sidebarPanel).toBe('snippets')
    expect(uiShelf().lastCreatedRowId).toBe('s1')
  })

  it('leaves the panel alone when the caller names none', () => {
    const settings = useSettingsStore()
    settings.setSidebarPanel('tools')
    uiShelf().markNewRow('x')
    expect(settings.sidebarPanel).toBe('tools')
    expect(uiShelf().lastCreatedRowId).toBe('x')
  })

  it('clears its mark only for the row that holds it', () => {
    const shell = uiShelf()
    shell.markNewRow('s1')
    shell.clearNewRow('other')
    expect(shell.lastCreatedRowId).toBe('s1')
    shell.clearNewRow('s1')
    expect(shell.lastCreatedRowId).toBeNull()
  })
})

describe('the sidebar notice', () => {
  it('clears itself, and a repeat restarts the wait', () => {
    vi.useFakeTimers()
    const shell = uiShelf()
    shell.showSidebarNotice('first')
    expect(shell.sidebarNotice).toBe('first')
    vi.advanceTimersByTime(SIDEBAR_NOTICE_MS - 1)
    shell.showSidebarNotice('second')
    vi.advanceTimersByTime(SIDEBAR_NOTICE_MS - 1)
    expect(shell.sidebarNotice).toBe('second')
    vi.advanceTimersByTime(1)
    expect(shell.sidebarNotice).toBe('')
    expect(SIDEBAR_NOTICE_MS).toBe(2500)
  })
})

describe('presentation mode and the window', () => {
  it('goes full screen on the way in', async () => {
    const shell = uiShelf()
    await shell.enterPresenting()
    expect(shell.presenting).toBe(true)
    expect(shell.wasFullScreen).toBe(false)
    expect(setFullScreen).toHaveBeenCalledWith(true)
    expect(isFull).toBe(true)
  })

  it('comes back out of full screen on the way out', async () => {
    const shell = uiShelf()
    await shell.enterPresenting()
    await shell.exitPresenting()
    expect(shell.presenting).toBe(false)
    expect(isFull).toBe(false)
  })

  it('leaves a window that was already full screen alone', async () => {
    isFull = true
    const shell = uiShelf()
    await shell.enterPresenting()
    expect(shell.wasFullScreen).toBe(true)
    expect(isFull).toBe(true)
    await shell.exitPresenting()
    expect(isFull).toBe(true)
    expect(setFullScreen).not.toHaveBeenCalled()
  })

  it('reads only an outright yes as full screen', async () => {
    isFullScreen.mockImplementation(async () => Promise.resolve('yes'))
    const shell = uiShelf()
    await shell.enterPresenting()
    expect(shell.wasFullScreen).toBe(false)
    expect(setFullScreen).toHaveBeenCalledWith(true)
  })

  it('toggles both ways through one action', async () => {
    const shell = uiShelf()
    await shell.togglePresenting()
    expect(shell.presenting).toBe(true)
    expect(isFull).toBe(true)
    await shell.togglePresenting()
    expect(shell.presenting).toBe(false)
    expect(isFull).toBe(false)
  })

  it('exits cleanly when it was never presenting', async () => {
    const shell = uiShelf()
    await shell.exitPresenting()
    expect(shell.presenting).toBe(false)
    expect(setFullScreen).not.toHaveBeenCalled()
  })

  it('survives a window that cannot report its state', async () => {
    Reflect.set(window, 'api', {})
    const shell = uiShelf()
    await expect(shell.enterPresenting()).resolves.toBeUndefined()
    expect(shell.presenting).toBe(true)
    await expect(shell.exitPresenting()).resolves.toBeUndefined()
    expect(shell.presenting).toBe(false)
  })

  it('survives a window with no bridge at all', async () => {
    Reflect.deleteProperty(window, 'api')
    const shell = uiShelf()
    await shell.togglePresenting()
    expect(shell.presenting).toBe(true)
  })
})

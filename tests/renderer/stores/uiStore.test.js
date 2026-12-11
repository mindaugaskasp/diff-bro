import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { OPEN_DIALOG_COUNT } from '../../../src/Shared/Ui/openDialogCount'
import {
  MOVED_ROW_MS,
  SIDEBAR_NOTICE_MS,
  useUiStore
} from '../../../src/renderer/src/stores/uiStore'
import { useSettingsStore } from '../../../src/renderer/src/stores/settingsStore'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

// All three actions were uncovered. openToolsPalette narrows paletteScope, and
// only commands.js widens it again — a pairing nothing asserted, so a palette
// permanently stuck in tools-only scope after one press would have shipped.
describe('uiStore', () => {
  it('knows while any dialog is open, however many are stacked', () => {
    const ui = useUiStore()
    expect(ui.hasOpenDialog).toBe(false)
    OPEN_DIALOG_COUNT.value = 2
    OPEN_DIALOG_COUNT.value -= 1
    expect(ui.hasOpenDialog).toBe(true)
    OPEN_DIALOG_COUNT.value -= 1
    expect(ui.hasOpenDialog).toBe(false)
    ui.showCommandPalette = true
    expect(ui.hasOpenDialog).toBe(true)
  })

  it('opens the Mermaid viewer with the diagram it was given', () => {
    const ui = useUiStore()
    expect(ui.mermaidView).toBeNull()
    ui.openMermaid('Flow', 'graph TD; a-->b')
    expect(ui.mermaidView).toEqual({ name: 'Flow', code: 'graph TD; a-->b', theme: '' })
  })

  // The per-viewing ground carried over from the editor preview's Expand.
  it('carries an optional ground through to the viewer', () => {
    const ui = useUiStore()
    ui.openMermaid('Flow', 'graph TD;', 'dark')
    expect(ui.mermaidView.theme).toBe('dark')
  })

  it('closing clears the viewer rather than leaving stale code behind', () => {
    const ui = useUiStore()
    ui.openMermaid('Flow', 'graph TD;')
    ui.closeMermaid()
    expect(ui.mermaidView).toBeNull()
  })

  it('opens the palette narrowed to tools', () => {
    const ui = useUiStore()
    expect(ui.paletteScope).toBe('all')
    ui.openToolsPalette()
    expect(ui.showCommandPalette).toBe(true)
    expect(ui.paletteScope).toBe('tools')
  })
})

// A row that just moved is somewhere new in a list the reader was already
// looking at — without a mark, the only feedback is that everything shifted.
// Its own key, not the new-row one: "created" and "moved" carry different
// badges, and a move must not claim a row is new.
describe('uiStore — the row a reorder just moved', () => {
  it('marks it, and clears itself after the wash', () => {
    vi.useFakeTimers()
    const ui = useUiStore()
    ui.markMovedRow('row-1')
    expect(ui.lastMovedRowId).toBe('row-1')
    vi.advanceTimersByTime(MOVED_ROW_MS)
    expect(ui.lastMovedRowId).toBeNull()
    vi.useRealTimers()
  })

  it('a second move retimes the wash rather than stacking two', () => {
    vi.useFakeTimers()
    const ui = useUiStore()
    ui.markMovedRow('row-1')
    vi.advanceTimersByTime(MOVED_ROW_MS - 100)
    ui.markMovedRow('row-2')
    vi.advanceTimersByTime(200)
    // The first row's timer must not clear the second row's mark.
    expect(ui.lastMovedRowId).toBe('row-2')
    vi.advanceTimersByTime(MOVED_ROW_MS)
    expect(ui.lastMovedRowId).toBeNull()
    vi.useRealTimers()
  })

  it('does not claim a moved row is a new one', () => {
    const ui = useUiStore()
    ui.markMovedRow('row-1')
    expect(ui.lastCreatedRowId).toBeNull()
  })
})

describe('a newly created row', () => {
  it('opens the sidebar panel that holds it', () => {
    const settings = useSettingsStore()
    useUiStore().markNewRow('s1', 'snippets')
    expect(settings.sidebarPanel).toBe('snippets')
    expect(useUiStore().lastCreatedRowId).toBe('s1')
  })

  it('leaves the panel alone when the caller names none', () => {
    const settings = useSettingsStore()
    settings.setSidebarPanel('tools')
    useUiStore().markNewRow('x')
    expect(settings.sidebarPanel).toBe('tools')
  })
})

describe('uiStore — the sidebar notice', () => {
  it('clears itself, and a repeat restarts the wait', () => {
    vi.useFakeTimers()
    const ui = useUiStore()
    ui.showSidebarNotice('first')
    vi.advanceTimersByTime(SIDEBAR_NOTICE_MS - 1)
    ui.showSidebarNotice('second')
    vi.advanceTimersByTime(SIDEBAR_NOTICE_MS - 1)
    expect(ui.sidebarNotice).toBe('second')
    vi.advanceTimersByTime(1)
    expect(ui.sidebarNotice).toBe('')
    vi.useRealTimers()
  })
})

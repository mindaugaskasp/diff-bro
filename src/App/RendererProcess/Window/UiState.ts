// A diagram open in the viewer; its ground is carried over from the editor preview.
interface MermaidView {
  readonly name: string
  readonly code: string
  readonly theme: string
}

// The window's chrome: which dialog, panel or palette is open. Shell state many
// modules raise and none owns; the flags keep the names the templates read.
export interface UiState {
  // A quiet line at the foot of the sidebar; empty when there is none.
  sidebarNotice: string
  // Which tool panel is open, by its registry id.
  textTool: string | null
  ['showCryptDialog']: boolean
  ['showSettingsDialog']: boolean
  ['showShortcutsDialog']: boolean
  ['showCommandPalette']: boolean
  // What the palette lists: every menu command, or just the tools.
  paletteScope: 'all' | 'tools'
  mermaidView: MermaidView | null
  // The context menu of a library row, opened where it was pressed.
  rowMenu: {
    readonly kind: 'snippet' | 'diff'
    readonly id: string
    readonly x: number
    readonly y: number
  } | null
  // The sidebar's filters, here because the tour drives both.
  sidebarQuery: string
  sidebarTags: string[]
  // How closely document content is read; not the window's zoom. Kept until reset.
  diffZoom: number
  // The snippet run output's own zoom, one for every pane. Kept until reset.
  outputZoom: number
  // The Snippets tour's hooks into Fill in.
  lastSnippetFill: { readonly snippetId: string | null } | null
  ['prefillFillDates']: boolean
  // Each request to save the snippet in front.
  snippetSaveRequest: number
  // Presentation is a thing done, never kept: no relaunch comes back to it.
  ['presenting']: boolean
  // So leaving presentation restores the window's own full screen.
  ['wasFullScreen']: boolean
  // One mark for the row just created, another for the row just moved.
  lastCreatedRowId: string | null
  lastMovedRowId: string | null
  // Which pane Settings opens on; null is its default.
  settingsTab: string | null
}

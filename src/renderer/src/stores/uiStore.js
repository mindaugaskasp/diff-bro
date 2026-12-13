// App chrome: which dialog, tool panel or palette is open. Shell state that many
// features raise and none owns, so it is core rather than a slice.

import { defineStore } from 'pinia'
import { ZOOM_DEFAULT, steppedZoom } from '../../../Modules/Comparison/renderer'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { OPEN_DIALOG_COUNT } from '../../../Shared/Ui/openDialogCount'

// How long a moved row stays washed. Matches the created-row wash so the two
// read as one language.
export const MOVED_ROW_MS = 4000
let movedTimer = null

export const SIDEBAR_NOTICE_MS = 2500
let sidebarNoticeTimer = null

export const useUiStore = defineStore('ui', {
  state: () => ({
    // A quiet line at the foot of the sidebar; empty when there is none.
    sidebarNotice: '',
    // Which tool panel is open (a registry id), null when none.
    textTool: null,
    // Encrypt/Decrypt tool dialog visibility.
    showCryptDialog: false,
    // Settings dialog (data location) visibility.
    showSettingsDialog: false,
    // Help → Keyboard Shortcuts dialog visibility.
    showShortcutsDialog: false,
    // ⌘K-style command palette visibility.
    showCommandPalette: false,
    // What the palette lists: every menu command, or just the tools.
    paletteScope: 'all',
    // Mermaid diagram viewer: { name, code } while open, null when closed.
    mermaidView: null,
    // The snippet row's colour popover: { id, x, y } while open, null when
    // closed. Core, not local to the sidebar: both snippet shelves raise it and
    // exactly one of it may be open.
    rowColorMenu: null,
    // The sidebar's two filters. Core rather than local to the sidebar because
    // the tour drives both — it types into the search, and it clears a tag
    // filter that would hide the very snippet a step points at — and the core
    // may not import a slice.
    sidebarQuery: '',
    /** @type {string[]} */
    sidebarTags: [],
    // How closely the COMPARISON is read. Not the app's zoom — Chromium's own
    // scaled the toolbar and sidebar with it, which is what ran the bar out of
    // room. Transient by design, like the diagram viewer's own zoom: it is a
    // "let me look closer at this", not a setting.
    diffZoom: ZOOM_DEFAULT,
    // The Snippets tour's hooks into Fill in, here because the core may not import a slice.
    lastSnippetFill: null,
    prefillFillDates: false,
    // ⌘S with a snippet in front: the snippet document that is showing answers it.
    snippetSaveRequest: 0,
    // Presentation mode: the comparison with every other surface hidden, for
    // showing a diff on a big screen. Never persisted — it is a thing you DO,
    // and coming back to an app with no chrome and no memory of why is a trap.
    presenting: false,
    // What the window was doing before presentation took it full screen, so
    // Escape restores that rather than always dropping out of full screen — a
    // reader who was already presenting full screen would lose it.
    wasFullScreen: false,
    // The row the new-row marker draws. ONE key, not one per collection: saving
    // a diff and then adding a snippet must leave one mark, not two. Never
    // persisted — a mark surviving a relaunch would be a second pinned-like
    // row state.
    lastCreatedRowId: null,
    // The row a reorder just moved. Its own key, not the one above: "created"
    // and "moved" carry different badges, and a move must not claim a row is
    // new. Self-clearing, because a move has no follow-up gesture to retire it
    // the way a create's does.
    lastMovedRowId: null,
    // Which pane Settings opens on; null is its default.
    settingsTab: null
  }),
  getters: {
    // Every DialogShell counts itself in and out (src/Shared/Ui).
    hasOpenDialog: (s) => OPEN_DIALOG_COUNT.value > 0 || s.showCommandPalette || !!s.mermaidView
  },
  actions: {
    showSidebarNotice(text) {
      this.sidebarNotice = text
      clearTimeout(sidebarNoticeTimer)
      sidebarNoticeTimer = setTimeout(() => {
        this.sidebarNotice = ''
      }, SIDEBAR_NOTICE_MS)
    },
    togglePresenting() {
      return this.presenting ? this.exitPresenting() : this.enterPresenting()
    },
    async enterPresenting() {
      this.wasFullScreen = (await window.api?.isFullScreen?.()) === true
      this.presenting = true
      if (!this.wasFullScreen) await window.api?.setFullScreen?.(true)
    },
    async exitPresenting() {
      if (!this.presenting) return
      this.presenting = false
      if (!this.wasFullScreen) await window.api?.setFullScreen?.(false)
    },
    openSettings(tab = null) {
      this.settingsTab = tab
      this.showSettingsDialog = true
    },
    markMovedRow(id) {
      clearTimeout(movedTimer)
      this.lastMovedRowId = id
      movedTimer = setTimeout(() => {
        if (this.lastMovedRowId === id) this.lastMovedRowId = null
      }, MOVED_ROW_MS)
    },
    // Something just created is shown where it lives, not left behind a panel.
    markNewRow(id, panel) {
      this.lastCreatedRowId = id
      if (panel) useSettingsStore().setSidebarPanel(panel)
    },
    clearNewRow(id) {
      if (this.lastCreatedRowId === id) this.lastCreatedRowId = null
    },
    requestSnippetSave() {
      this.snippetSaveRequest++
    },
    zoomDiff(direction) {
      this.diffZoom = steppedZoom(this.diffZoom, direction)
    },
    // Open the Mermaid viewer for a diagram's decrypted source. `theme` carries
    // a per-viewing ground over from the editor preview; the viewer falls back
    // to the stored default without one.
    openMermaid(name, code, theme = '') {
      this.mermaidView = { name, code, theme }
    },
    closeMermaid() {
      this.mermaidView = null
    },
    // The command palette, scoped to tools.
    openToolsPalette() {
      this.paletteScope = 'tools'
      this.showCommandPalette = true
    }
  }
})

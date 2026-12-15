import { defineStore } from 'pinia'
import { keptZoom, steppedZoom } from '../../../Modules/Comparison/renderer'
import { OPEN_DIALOG_COUNT } from '../../../Shared/Ui/Dialog/openDialogCount'
import { storedJson } from '../Persistence/storedJson'
import { storeText } from '../Persistence/storeText'
import { bridgeFunction } from '../WindowApi/bridgeFunction'
import { MOVED_ROW_MS } from './movedRowMs'
import { RowTimers } from './RowTimers'
import { SIDEBAR_NOTICE_MS } from './sidebarNoticeMs'
import { uiAtRest } from './uiAtRest'
import type { UiState } from './UiState'
import { useSettingsStore } from '../Settings/useSettingsStore'

const TIMERS = new RowTimers()
const ZOOM_KEPT_AS = 'zoom'
const OUTPUT_ZOOM_KEPT_AS = 'outputZoom'

// The window's chrome: which dialog, panel or palette is open.
export const useUiStore = defineStore('ui', {
  state: (): UiState => ({
    ...uiAtRest(),
    diffZoom: keptZoom(storedJson(ZOOM_KEPT_AS, null)),
    outputZoom: keptZoom(storedJson(OUTPUT_ZOOM_KEPT_AS, null))
  }),
  getters: {
    // Every DialogShell counts itself in and out; the palette and the viewer are not shells.
    hasOpenDialog: (state): boolean =>
      OPEN_DIALOG_COUNT.value > 0 || state.showCommandPalette || state.mermaidView !== null
  },
  actions: {
    showSidebarNotice(text: string): void {
      this.sidebarNotice = text
      TIMERS.afterNotice(SIDEBAR_NOTICE_MS, () => {
        this.sidebarNotice = ''
      })
    },
    togglePresenting(): Promise<void> {
      return this.presenting ? this.exitPresenting() : this.enterPresenting()
    },
    async enterPresenting(): Promise<void> {
      this.wasFullScreen = (await bridgeFunction('isFullScreen')?.()) === true
      this.presenting = true
      if (!this.wasFullScreen) await bridgeFunction('setFullScreen')?.(true)
    },
    async exitPresenting(): Promise<void> {
      if (!this.presenting) return
      this.presenting = false
      if (!this.wasFullScreen) await bridgeFunction('setFullScreen')?.(false)
    },
    openSettings(tab: string | null = null): void {
      this.settingsTab = tab
      this.showSettingsDialog = true
    },
    markMovedRow(id: string): void {
      this.lastMovedRowId = id
      TIMERS.afterMove(MOVED_ROW_MS, () => {
        if (this.lastMovedRowId === id) this.lastMovedRowId = null
      })
    },
    // Something just created is shown where it lives, not left behind a panel.
    markNewRow(id: string, panel?: string): void {
      this.lastCreatedRowId = id
      if (panel !== undefined) useSettingsStore().setSidebarPanel(panel)
    },
    clearNewRow(id: string): void {
      if (this.lastCreatedRowId === id) this.lastCreatedRowId = null
    },
    requestSnippetSave(): void {
      this.snippetSaveRequest++
    },
    zoomDiff(direction: number): void {
      this.diffZoom = steppedZoom(this.diffZoom, direction)
      storeText(ZOOM_KEPT_AS, JSON.stringify({ level: this.diffZoom }))
    },
    zoomOutput(direction: number): void {
      this.outputZoom = steppedZoom(this.outputZoom, direction)
      storeText(OUTPUT_ZOOM_KEPT_AS, JSON.stringify({ level: this.outputZoom }))
    },
    openMermaid(name: string, code: string, theme = ''): void {
      this.mermaidView = { name, code, theme }
    },
    closeMermaid(): void {
      this.mermaidView = null
    },
    openToolsPalette(): void {
      this.paletteScope = 'tools'
      this.showCommandPalette = true
    }
  }
})

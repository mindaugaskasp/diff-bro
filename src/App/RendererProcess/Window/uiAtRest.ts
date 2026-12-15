import { ZOOM_DEFAULT } from '../../../Modules/Comparison/renderer'
import type { UiState } from './UiState'

export const uiAtRest = (): UiState => ({
  sidebarNotice: '',
  textTool: null,
  ['showCryptDialog']: false,
  ['showSettingsDialog']: false,
  ['showShortcutsDialog']: false,
  ['showCommandPalette']: false,
  paletteScope: 'all',
  mermaidView: null,
  rowColorMenu: null,
  sidebarQuery: '',
  sidebarTags: [],
  diffZoom: ZOOM_DEFAULT,
  outputZoom: ZOOM_DEFAULT,
  lastSnippetFill: null,
  ['prefillFillDates']: false,
  snippetSaveRequest: 0,
  ['presenting']: false,
  ['wasFullScreen']: false,
  lastCreatedRowId: null,
  lastMovedRowId: null,
  settingsTab: null
})

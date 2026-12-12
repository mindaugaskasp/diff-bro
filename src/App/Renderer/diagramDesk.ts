import type { DiagramDesk } from '../../Modules/Comparison/renderer'
import { useSettingsStore } from '../../renderer/src/stores/settingsStore.js'
import { isDarkTheme } from '../../renderer/src/utils/themes.js'
import { diagramModel } from './diagramModel'
import { isFullScreen } from './isFullScreen'
import { persistence } from './persistence'
import { renderMermaid } from './renderMermaid'

// The settings store, by the one field read: its type is inferred from
// JavaScript.
const themeName = (): unknown => Reflect.get(useSettingsStore(), 'theme')

// Drawing a diagram, bound to the app's theme and to Mermaid.
export const diagramDesk: DiagramDesk = {
  isDarkApp: () => isDarkTheme(themeName()),
  draw: renderMermaid,
  model: diagramModel,
  isFullScreen,
  persistence
}

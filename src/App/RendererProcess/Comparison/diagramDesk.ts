import type { DiagramDesk } from '../../../Modules/Comparison/renderer'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { isDarkTheme } from '../../../Modules/Settings/renderer'
import { diagramModel } from './diagramModel'
import { isFullScreen } from '../Presentation/isFullScreen'
import { persistence } from '../Persistence/persistence'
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

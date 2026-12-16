import type { DiagramDesk } from '../../../Modules/Comparison/renderer'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { isDarkTheme } from '../../../Modules/Settings/renderer'
import { diagramModel } from './diagramModel'
import { isFullScreen } from '../Presentation/isFullScreen'
import { persistence } from '../Persistence/persistence'
import { renderMermaid } from './renderMermaid'
import { sanitizedSvg } from './sanitizedSvg'

// Drawing a diagram, bound to the app's theme and to Mermaid.
export const diagramDesk: DiagramDesk = {
  isDarkApp: () => isDarkTheme(useSettingsStore().theme),
  draw: async (code, mode) => sanitizedSvg(await renderMermaid(code, mode)),
  model: diagramModel,
  isFullScreen,
  persistence
}

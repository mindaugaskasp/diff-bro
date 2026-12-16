import { CONVERT_TOOLS } from './convertTools'
import type { QuickLookRow } from './QuickLookRow'

interface OfferedTool {
  readonly icon: string
  readonly kindKey: string
  readonly hue: string
  readonly groupKey: string
}

interface Naming {
  readonly translate: (key: string) => string
  readonly toolOf: (id: string) => OfferedTool | undefined
}

// The tools as rows a search can find, each named by its alias. A tool
// its own module does not have is left out.
export function convertRows(naming: Naming): QuickLookRow[] {
  return CONVERT_TOOLS.flatMap((offered) => {
    const tool = naming.toolOf(offered.id)
    if (!tool) return []
    return [
      {
        kind: 'command',
        id: offered.id,
        name: naming.translate(offered.nameKey),
        panel: offered.panel,
        icon: tool.icon,
        hue: tool.hue,
        groupKey: tool.groupKey,
        action: naming.translate(tool.kindKey)
      }
    ]
  })
}

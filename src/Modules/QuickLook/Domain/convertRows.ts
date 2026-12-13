import { CONVERT_TOOLS } from './convertTools'
import type { QuickLookRow } from './QuickLookRow'

interface Naming {
  readonly translate: (key: string) => string
  // The tool as its own module knows it: its icon and the word for what
  // it does, so the launcher and the tools panel agree.
  readonly toolOf: (id: string) => { readonly icon: string; readonly kindKey: string } | undefined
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
        action: naming.translate(tool.kindKey)
      }
    ]
  })
}

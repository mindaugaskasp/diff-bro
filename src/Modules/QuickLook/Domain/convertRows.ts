import { CONVERT_TOOLS } from './convertTools'
import type { QuickLookRow } from './QuickLookRow'

interface Naming {
  readonly translate: (key: string) => string
  // The tool as its own module knows it: its icon and the word for what
  // it does, so the launcher and the tools panel agree.
  readonly toolOf: (id: string) => { readonly icon: string; readonly kindKey: string }
}

// The tools as rows a search can find, each named by its alias.
export function convertRows(naming: Naming): QuickLookRow[] {
  return CONVERT_TOOLS.map((offered) => {
    const tool = naming.toolOf(offered.id)
    return {
      kind: 'command',
      id: offered.id,
      name: naming.translate(offered.nameKey),
      panel: offered.panel,
      icon: tool.icon,
      action: naming.translate(tool.kindKey)
    }
  })
}

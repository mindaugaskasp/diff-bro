import { recentTools } from './recentTools'
import type { StoredIds } from './StoredIds'
import type { Tool } from './Tool'
import { TOOLS } from './tools'

export interface ToolSection {
  readonly labelKey: string
  readonly items: readonly Tool[]
}

export function toolSections(ids: StoredIds): ToolSection[] {
  const recent = recentTools(ids)
  if (recent.length === 0) return [{ labelKey: 'tools.section.all', items: TOOLS }]
  return [
    { labelKey: 'tools.section.recent', items: recent },
    { labelKey: 'tools.section.other', items: TOOLS.filter((tool) => !recent.includes(tool)) }
  ]
}

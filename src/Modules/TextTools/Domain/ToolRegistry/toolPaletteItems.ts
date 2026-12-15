import type { StoredIds } from './StoredIds'
import type { Tool } from './Tool'
import { toolSections } from './toolSections'

export type PaletteTool = Tool & { readonly sectionKey: string }

// One flat array, so keyboard navigation is one index. The row that opens a
// section carries its label.
export function toolPaletteItems(ids: StoredIds): PaletteTool[] {
  return toolSections(ids).flatMap(({ labelKey, items }) =>
    items.map((tool, index) => ({ ...tool, sectionKey: index === 0 ? labelKey : '' }))
  )
}

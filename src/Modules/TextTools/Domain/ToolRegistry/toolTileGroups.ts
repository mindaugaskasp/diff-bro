import { TOOL_GROUPS } from './toolGroups'

export interface TileGroup<TTool> {
  readonly key: string
  readonly labelKey: string
  readonly tools: TTool[]
}

// The Tools panel's sections: Pinned first in pin order, then each group without
// its pinned tools. A section the search emptied is dropped.
export function toolTileGroups<TTool extends { readonly id: string }>(
  tools: readonly TTool[],
  pinnedIds: readonly string[]
): TileGroup<TTool>[] {
  const byId = new Map(tools.map((tool) => [tool.id, tool]))
  const found = (ids: readonly string[]): TTool[] => ids.flatMap((id) => byId.get(id) ?? [])
  const sections = [
    { key: 'pinned', labelKey: 'toolGroups.pinned', tools: found(pinnedIds) },
    ...TOOL_GROUPS.map((group) => ({
      key: group.hue,
      labelKey: group.labelKey,
      tools: found(group.ids.filter((id) => !pinnedIds.includes(id)))
    }))
  ]
  return sections.filter((section) => section.tools.length > 0)
}

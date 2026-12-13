import type { Growing } from './isPlaced'
import type { TagNode } from './TagTree'

// The sections as they are shown: counted, and in name order at every level.
export function finishedNodes<TEntry>(
  nodes: ReadonlyMap<string, Growing<TEntry>>
): TagNode<TEntry>[] {
  return [...nodes.values()]
    .map(({ path, label, items, children, all }) => ({
      path,
      label,
      items,
      count: all.size,
      children: finishedNodes(children)
    }))
    .toSorted((one, other) => one.label.localeCompare(other.label))
}

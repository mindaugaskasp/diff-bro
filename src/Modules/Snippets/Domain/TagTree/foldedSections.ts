import type { TagNode } from './TagTree'

function foldedNode<TEntry>(node: TagNode<TEntry>): TagNode<TEntry> {
  const [only, ...others] = node.children
  if (node.items.length > 0 || only === undefined || others.length > 0)
    return { ...node, children: foldedSections(node.children) }
  const inner = foldedNode(only)
  return { ...inner, label: `${node.label} / ${inner.label}`, foldedFrom: node }
}

// A section with no rows of its own and one section inside it reads as one
// "parent / child" header: the level separates nothing.
export function foldedSections<TEntry>(nodes: readonly TagNode<TEntry>[]): TagNode<TEntry>[] {
  return nodes.map(foldedNode)
}

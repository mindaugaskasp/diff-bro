export interface Growing<TEntry> {
  readonly path: string
  readonly label: string
  readonly items: TEntry[]
  readonly children: Map<string, Growing<TEntry>>
  readonly all: Set<TEntry>
}

function nodeIn<TEntry>(
  ...[nodes, path, label]: [Map<string, Growing<TEntry>>, string, string]
): Growing<TEntry> {
  const fresh = {
    path,
    label,
    items: [],
    children: new Map(),
    all: new Set<TEntry>()
  }
  const node = nodes.get(path) ?? fresh
  nodes.set(path, node)
  return node
}

// Puts an entry at the end of a path, making the sections on the way and
// counting it in each. An empty path places nothing.
export function isPlaced<TEntry>(
  ...[roots, entry, parts]: [Map<string, Growing<TEntry>>, TEntry, readonly string[]]
): boolean {
  let nodes = roots
  let leaf: Growing<TEntry> | null = null
  for (const [depth, label] of parts.entries()) {
    leaf = nodeIn(nodes, parts.slice(0, depth + 1).join('/'), label)
    leaf.all.add(entry)
    nodes = leaf.children
  }
  if (leaf && !leaf.items.includes(entry)) leaf.items.push(entry)
  return leaf !== null
}

function isRecord(node: unknown): node is Readonly<Record<string, unknown>> {
  return node !== null && typeof node === 'object'
}

export function sortDeep(tree: unknown): unknown {
  if (Array.isArray(tree)) return tree.map((node: unknown) => sortDeep(node))
  if (!isRecord(tree)) return tree
  return Object.fromEntries(
    Object.keys(tree)
      .toSorted()
      .map((key) => [key, sortDeep(tree[key])])
  )
}

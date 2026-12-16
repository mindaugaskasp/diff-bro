// A message catalogue walked to its leaves, each with its dotted path.
export type CatalogueLeaf = readonly [path: string, leaf: unknown]

export const isBranch = (node: unknown): node is object => typeof node === 'object' && node !== null

const pathOf = (prefix: string, key: string): string => (prefix ? `${prefix}.${key}` : key)

export function catalogueEntries(tree: unknown, prefix = ''): CatalogueLeaf[] {
  if (!isBranch(tree)) return []
  return Object.entries(tree).flatMap(([key, node]): CatalogueLeaf[] =>
    isBranch(node) ? catalogueEntries(node, pathOf(prefix, key)) : [[pathOf(prefix, key), node]]
  )
}

export function catalogueLeaves(tree: unknown): (readonly [path: string, label: string])[] {
  return catalogueEntries(tree).flatMap(([path, leaf]) =>
    typeof leaf === 'string' ? [[path, leaf] as const] : []
  )
}

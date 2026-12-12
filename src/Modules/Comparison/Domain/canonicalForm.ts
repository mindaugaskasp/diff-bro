import { isTreeMap } from './isTreeMap'
import { jsonText } from './jsonText'
import { MAX_TREE_DEPTH } from './maxTreeDepth'

function mapForm(tree: Readonly<Record<string, unknown>>, depth: number): string {
  const fields = Object.keys(tree)
    .toSorted()
    .map((key) => `${JSON.stringify(key)}:${canonicalForm(tree[key], depth + 1)}`)
  return `{${fields.join(',')}}`
}

// One text for one tree, used to tell list items apart. Keys are sorted,
// so two items that differ only in key order are the same item.
export function canonicalForm(tree: unknown, depth = 0): string {
  if (depth >= MAX_TREE_DEPTH) return '"…"'
  if (Array.isArray(tree)) {
    return `[${tree.map((one: unknown) => canonicalForm(one, depth + 1)).join(',')}]`
  }
  if (isTreeMap(tree)) return mapForm(tree, depth)
  return jsonText(tree) ?? 'undefined'
}

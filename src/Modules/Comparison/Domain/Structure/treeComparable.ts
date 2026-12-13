import { parseStructured } from './parseStructured'
import type { StructureReaders } from './StructureReaders'

export type TreeComparable =
  | { readonly kind: 'tree'; readonly tree: unknown }
  | { readonly kind: 'tree'; readonly error: string }

// A side as a tree. It is reached only when the reader turns Structure on:
// a JSON file is still a text file, and its line diff is often the one
// wanted. A fault travels as a fault, never as a tree.
export function treeComparable(
  ...[file, kind, readers]: [{ readonly content?: unknown }, string, StructureReaders]
): TreeComparable {
  const read = parseStructured(file.content, kind, readers)
  return read.ok ? { kind: 'tree', tree: read.value } : { kind: 'tree', error: read.error }
}

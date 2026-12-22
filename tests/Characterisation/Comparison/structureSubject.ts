// The one file that knows where the structure comparison lives: reading
// JSON, YAML and XML into plain values, naming the format two sides share,
// the tree of what differs, and which of its rows are shown. The suite
// beside it is frozen through the conversion; only these bindings move.
import { parse as parseYaml } from 'yaml'
import { diffStructures } from '../../../src/Modules/Comparison/Domain/Structure/diffStructures'
import { isTreeSide as moduleIsTreeSide } from '../../../src/Modules/Comparison/Domain/Structure/isTreeSide'
import { MAX_TREE_DEPTH as MODULE_MAX_DEPTH } from '../../../src/Modules/Comparison/Domain/Structure/maxTreeDepth'
import { MAX_TREE_ROWS as MODULE_MAX_ROWS } from '../../../src/Modules/Comparison/Domain/Structure/maxTreeRows'
import { parseStructured } from '../../../src/Modules/Comparison/Domain/Structure/parseStructured'
import { structuredKind as moduleKind } from '../../../src/Modules/Comparison/Domain/Structure/structuredKind'
import { structurePairDiff } from '../../../src/Modules/Comparison/Domain/Structure/structurePairDiff'
import type { StructureReaders } from '../../../src/Modules/Comparison/Domain/Structure/StructureReaders'
import { treeComparable as moduleComparable } from '../../../src/Modules/Comparison/Domain/Structure/treeComparable'
import type { TreeRow } from '../../../src/Modules/Comparison/Domain/Structure/TreeRow'
import { visibleStructureRows } from '../../../src/Modules/Comparison/Domain/Structure/visibleStructureRows'
import { detectTextFormat } from '../../../src/Modules/TextTools/Domain/TextFormat/detectTextFormat'
import { parseXml } from '../../../src/Modules/TextTools/Renderer/Xml/parseXml'
import type { StructureDiff } from '../../../src/Modules/Comparison/Domain/Structure/StructureDiff'

export type { StructureDiff, TreeRow }

const readers: StructureReaders = { parseYaml, parseXml, detectFormat: detectTextFormat }

export const MAX_TREE_ROWS: number = MODULE_MAX_ROWS
export const MAX_TREE_DEPTH: number = MODULE_MAX_DEPTH

// What a text holds, or why it could not be read.
export interface Parsed {
  readonly tree?: unknown
  readonly error?: string
}

// The keys a parsed tree holds under one of its own, in their order.
export function keysUnder(tree: unknown, key: string): string[] {
  const held: unknown = Reflect.get(Object(tree) as object, key)
  return Object.keys(Object(held) as object)
}

export function parsedTree(text: unknown, kind: unknown): Parsed {
  const read = parseStructured(text, String(kind), readers)
  return read.ok ? { tree: read.value } : { error: read.error }
}

interface Side {
  readonly name?: string
  readonly content?: unknown
}

// The format both sides are, or null.
export const structuredKind = (left: Side | null, right: Side | null): string | null =>
  moduleKind(left, right, readers)

export const structureDiff = (left: unknown, right: unknown): StructureDiff =>
  diffStructures(left, right)

// The rows worth showing: all of them, or what changed with its ancestors.
export const visibleRows = (rows: TreeRow[], shouldShowAll: boolean): TreeRow[] =>
  visibleStructureRows(rows, shouldShowAll)

// Two loaded files compared as the format both are, or null where there is
// nothing to compare.
export const pairDiff = (left: Side, right: Side, kind: string | null): StructureDiff | null =>
  structurePairDiff([left, right], kind, readers)

// Whether a side can be read as a tree at all.
export const isTreeSide = (file: unknown, kind: unknown): boolean => moduleIsTreeSide(file, kind)

export function treeComparable(file: Side, kind: string): Parsed & { kind: string } {
  return moduleComparable(file, kind, readers)
}

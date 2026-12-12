// The one file that knows where the structure comparison lives: reading
// JSON, YAML and XML into plain values, naming the format two sides share,
// the tree of what differs, and which of its rows are shown. The suite
// beside it is frozen through the conversion; only these bindings move.
import { structureAdapter } from '../../../src/renderer/src/adapters/structureAdapter.js'
import * as diffing from '../../../src/renderer/src/utils/structuralDiff.js'
import { structurePairDiff } from '../../../src/renderer/src/utils/structurePair.js'
import { visibleStructureRows } from '../../../src/renderer/src/utils/structureRows.js'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

export const MAX_TREE_ROWS: number = diffing.MAX_TREE_ROWS
export const MAX_TREE_DEPTH: number = diffing.MAX_TREE_DEPTH

export type Status = 'same' | 'added' | 'removed' | 'changed'

export interface TreeRow {
  readonly depth: number
  // A key, a position, or an element name.
  readonly label: string
  // Its own for each row; a dot inside a label is escaped.
  readonly path: string | null
  readonly parent: string | null
  readonly status: Status
  // It opens a map or a list and holds no value of its own.
  readonly isContainer: boolean
  readonly left?: string
  readonly right?: string
  readonly leftType?: string
  readonly rightType?: string
}

export interface StructureDiff {
  readonly rows: TreeRow[]
  // Rows past the cap, which are counted and not handed back.
  readonly hiddenCount: number
  readonly stats: { added: number; removed: number; changed: number }
}

// What a text holds, or why it could not be read.
export interface Parsed {
  readonly tree?: unknown
  readonly error?: string
}

const parsedOf = (legacy: { ['value']?: unknown; error?: string }): Parsed =>
  legacy.error === undefined ? { tree: legacy.value } : { error: legacy.error }

// The keys a parsed tree holds under one of its own, in their order.
export function keysUnder(tree: unknown, key: string): string[] {
  const held: unknown = Reflect.get(Object(tree) as object, key)
  return Object.keys(Object(held) as object)
}

export const parsedTree = (text: unknown, kind: unknown): Parsed =>
  parsedOf(run(diffing.parseStructured, text, kind))

interface Side {
  readonly name?: string
  readonly content?: unknown
}

// The format both sides are, or null.
export const structuredKind = (left: Side | null, right: Side | null): string | null =>
  run(diffing.structuredKind, left, right)

const rowOf = (legacy: Fields): TreeRow => {
  const { container, ...rest } = legacy
  return { ...(rest as Omit<TreeRow, 'isContainer'>), isContainer: container === true }
}

const diffOf = (legacy: {
  rows: Fields[]
  hidden: number
  stats: StructureDiff['stats']
}): StructureDiff => ({
  rows: legacy.rows.map(rowOf),
  hiddenCount: legacy.hidden,
  stats: legacy.stats
})

export const structureDiff = (left: unknown, right: unknown): StructureDiff =>
  diffOf(run(diffing.diffStructures, left, right))

// The rows worth showing: all of them, or what changed with its ancestors.
export function visibleRows(rows: readonly TreeRow[], shouldShowAll: boolean): TreeRow[] {
  const shown: TreeRow[] = run(visibleStructureRows, rows, shouldShowAll)
  return shown
}

// Two loaded files compared as the format both are, or null where there is
// nothing to compare.
export function pairDiff(left: Side, right: Side, kind: string | null): StructureDiff | null {
  const told = run(structurePairDiff, left, right, kind) as Parameters<typeof diffOf>[0] | null
  return told && diffOf(told)
}

// Whether a side can be read as a tree at all.
export const isTreeSide = (file: unknown, kind: unknown): boolean =>
  structureAdapter.matches(file, kind)

export function treeComparable(file: Side, kind: string): Parsed & { kind: string } {
  const told = structureAdapter.toComparable(file as never, kind as never) as {
    kind: string
    ['value']?: unknown
    error?: string
  }
  return { kind: told.kind, ...parsedOf(told) }
}

import type { Graph } from './Graph'
import { recordOf } from '../Record/recordOf'
import type { GraphEdge } from './GraphEdge'
import type { GraphNode } from './GraphNode'

// An entity's id carries the order it was parsed in (entity-CUSTOMER-0),
// so putting one above renumbers every one below and the whole diagram
// reads as rewritten. The name between is what stays.
const ENTITY_ID = /^entity-(.+)-\d+$/u

// Mermaid writes an id or a label as text or as a number.
function textOf(held: unknown): string {
  if (typeof held === 'string') return held
  return typeof held === 'number' ? held.toString() : ''
}

const semanticId = (raw: unknown): string => ENTITY_ID.exec(textOf(raw))?.[1] ?? textOf(raw)

function nodeOf(parsed: unknown): GraphNode {
  const { id, label, text, shape, isGroup, parentId } = recordOf(parsed)
  const parent = semanticId(parentId)
  return {
    id: semanticId(id),
    label: textOf(label ?? text),
    shape: typeof shape === 'string' ? shape : null,
    isGroup: isGroup === true,
    parentId: parent === '' ? null : parent
  }
}

function edgeOf(parsed: unknown): GraphEdge {
  const { start, end, label } = recordOf(parsed)
  return { start: semanticId(start), end: semanticId(end), label: textOf(label) }
}

const fieldOf = (held: unknown, key: string): unknown =>
  typeof held === 'object' && held !== null ? Reflect.get(held, key) : undefined

// Flowcharts, state, class and entity diagrams hand back one shape of
// nodes and edges. Sequence, gantt, pie and the rest each keep a model of
// their own and have none.
function parsedGraph(model: unknown): unknown {
  const read = fieldOf(model, 'getData')
  return typeof read === 'function' ? Reflect.apply(read, model, []) : null
}

// What Mermaid parsed, as a graph; null for a kind with no graph.
export function graphOf(diagram: unknown): Graph | null {
  const model = fieldOf(diagram, 'db')
  const { nodes, edges } = recordOf(parsedGraph(model))
  if (!Array.isArray(nodes) || !Array.isArray(edges)) return null
  const type = fieldOf(diagram, 'type') ?? fieldOf(model, 'type') ?? 'unknown'
  return { type: textOf(type), nodes: nodes.map(nodeOf), edges: edges.map(edgeOf) }
}

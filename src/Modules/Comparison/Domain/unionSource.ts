import type { EdgeRow, GraphDiff, GraphStatus, NodeRow } from './Graph'

// A label comes from the compared files, so it is hostile text written
// back into Mermaid syntax. Everything structural is taken out: a quote
// becomes the entity Mermaid reads as one, and what opens a directive, a
// statement or a shape is stripped and not escaped. No real label needs
// them, and stripping cannot be half right the way an escape table can.
const safeLabel = (raw: string): string =>
  raw
    .replaceAll(/[\r\n]+/gu, ' ')
    .replaceAll(/[%{}[\]()<>;|]/gu, ' ')
    .replaceAll(/-{2,}>?/gu, ' ')
    .trim()
    .slice(0, 200)
    // Last, or the strip above would take the entity's own semicolon.
    .replaceAll('"', '#quot;')

// A Mermaid id is a bare word; anything else would end the token.
function safeId(raw: string): string {
  const bare = raw.replaceAll(/[^A-Za-z0-9_]/gu, '_')
  return bare === '' ? 'n' : bare
}

// Status rides on a class and never on a classDef: Mermaid compiles a
// classDef to an inline fill no theme can re-tint. The classes are styled
// from tokens in the app's own stylesheet.
function nodeLine(node: NodeRow): string {
  const hasFormer = node.status === 'changed' && node.was !== undefined && node.was !== ''
  const label = safeLabel(hasFormer ? `${node.label} (was: ${node.was ?? ''})` : node.label)
  return `  ${safeId(node.id)}["${label}"]:::${node.status}`
}

interface Link {
  readonly open: string
  readonly close: string
  readonly plain: string
}

// Status through Mermaid's own link syntax, because a class on an edge is
// parsed and then dropped. A dotted link and a thick one each draw under a
// class of their own, and since every edge here is written by this file,
// those two classes mean removed and added.
const SOLID: Link = { open: '--', close: '-->', plain: '-->' }
const LINKS: Readonly<Record<GraphStatus, Link>> = {
  removed: { open: '-.', close: '.->', plain: '-.->' },
  added: { open: '==', close: '==>', plain: '==>' },
  changed: SOLID,
  renamed: SOLID,
  same: SOLID
}

function edgeLine(edge: EdgeRow): string {
  const link = LINKS[edge.status]
  const label = safeLabel(edge.label)
  const arrow = label === '' ? link.plain : `${link.open} ${label} ${link.close}`
  return `  ${safeId(edge.start)} ${arrow} ${safeId(edge.end)}`
}

// One Mermaid source holding both revisions, so the comparison draws
// through a single layout. Two drawings drift: putting in one node moves
// everything below it, and a reader cannot tell drift from change. It is
// a flowchart whatever the diagram was.
export function unionSource(diff: GraphDiff | null): string {
  const { nodes = [], edges = [] } = diff ?? {}
  return `${['flowchart TD', ...nodes.map(nodeLine), ...edges.map(edgeLine)].join('\n')}\n`
}

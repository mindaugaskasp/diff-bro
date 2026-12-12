let drawn = 0

// An id for the node Mermaid measures a drawing against: its own for each
// drawing in a session, and safe in a selector.
export function nextDiagramId(): string {
  drawn += 1
  return `mermaid-${drawn.toString()}`
}

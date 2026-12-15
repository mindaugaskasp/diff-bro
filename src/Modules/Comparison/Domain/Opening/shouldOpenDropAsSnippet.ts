export interface DroppedFiles {
  readonly count: number
  // The side it was dropped on, where it was dropped on one.
  readonly targetSide: string | null | undefined
  readonly hasLeft: boolean
  readonly hasRight: boolean
  readonly isOnSnippet: boolean
}

// One file dropped on an empty window opens the way Open With does: as a
// snippet.
export function shouldOpenDropAsSnippet(dropped: DroppedFiles): boolean {
  const isEmptyWindow = !dropped.hasLeft && !dropped.hasRight && !dropped.isOnSnippet
  return dropped.count === 1 && (dropped.targetSide ?? '') === '' && isEmptyWindow
}

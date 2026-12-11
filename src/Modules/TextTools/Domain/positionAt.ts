export interface Position {
  readonly line: number
  readonly column: number
}

// One-based, from a zero-based offset.
export function positionAt(content: string, offset: number): Position {
  const lines = content.slice(0, offset).split('\n')
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 }
}

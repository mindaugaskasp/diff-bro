export interface Position {
  readonly line: number
  readonly column: number
}

// One-based, from a zero-based offset.
export function positionAt(content: string, offset: number): Position {
  const before = content.slice(0, offset)
  return { line: before.split('\n').length, column: before.length - before.lastIndexOf('\n') }
}

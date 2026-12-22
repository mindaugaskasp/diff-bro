import type { Position } from './Position'
// One-based, from a zero-based offset.
export function positionAt(content: string, offset: number): Position {
  const before = content.slice(0, offset)
  return { line: before.split('\n').length, column: before.length - before.lastIndexOf('\n') }
}

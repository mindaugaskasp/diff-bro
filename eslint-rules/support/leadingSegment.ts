import { nameSegments } from './nameSegments.ts'

export function isLedBy(name: string, prefixes: readonly string[]): boolean {
  const leading = nameSegments(name).at(0)
  return leading !== undefined && prefixes.includes(leading)
}

export function hasLeadingSegment(name: string, prefixes: readonly string[]): boolean {
  return nameSegments(name).length > 1 && isLedBy(name, prefixes)
}

import { nameSegments } from './nameSegments'

export function keyNameLength(name: string): number {
  return nameSegments(name).length
}

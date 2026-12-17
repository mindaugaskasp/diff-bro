import type { LineChange } from '../Toolbar/diffLineStats'
import { changeLine } from './changeLine'

export function changePlace(changes: readonly LineChange[], line: number): number {
  return Math.max(1, changes.filter((change) => changeLine(change) <= line).length)
}

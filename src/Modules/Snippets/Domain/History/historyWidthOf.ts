import { clampHistoryWidth } from './clampHistoryWidth'
import { HISTORY_WIDTH } from './historyWidth'

function widthIn(stored: string): unknown {
  try {
    const kept: unknown = JSON.parse(stored)
    return typeof kept === 'object' && kept !== null ? Reflect.get(kept, 'width') : undefined
  } catch {
    return undefined
  }
}

// The width the panel was left at, from what is stored of it.
export function historyWidthOf(stored: string | null): number {
  return clampHistoryWidth(widthIn(stored ?? '{}') ?? HISTORY_WIDTH, Infinity)
}

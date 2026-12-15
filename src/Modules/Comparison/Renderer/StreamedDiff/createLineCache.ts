import { reactive } from 'vue'
import type { SideName } from '../ComparisonStore/ComparisonState'

// Lines held a side. Well past any viewport, so scrolling back a page is
// instant; emptied whole when it fills, because an exact least-recently-used
// order would cost more than reading a window again.
const MAX_HELD_LINES = 20_000

export interface LineCache {
  // The text of a line; empty until it has been read.
  textAt: (side: SideName, line: number) => string
  isHolding: (side: SideName, from: number, until: number) => boolean
  keep: (side: SideName, from: number, lines: readonly string[]) => void
  clear: () => void
}

// The text of the lines a streamed comparison has read, by side and line.
export function createLineCache(): LineCache {
  const held = {
    left: reactive(new Map<number, string>()),
    right: reactive(new Map<number, string>())
  }
  return {
    textAt: (side, line) => held[side].get(line) ?? '',
    isHolding(side, from, until): boolean {
      for (let line = from; line < until; line += 1) if (!held[side].has(line)) return false
      return true
    },
    keep(side, from, lines): void {
      if (held[side].size > MAX_HELD_LINES) held[side].clear()
      for (const [place, text] of lines.entries()) held[side].set(from + place, text)
    },
    clear(): void {
      held.left.clear()
      held.right.clear()
    }
  }
}

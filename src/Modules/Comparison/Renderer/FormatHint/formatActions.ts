import type { SideName } from '../ComparisonStore/ComparisonState'
import type { ComparisonSelf, FormatActions } from '../ComparisonStore/ComparisonStore'
import type { FormatHint } from '../../Domain/FormatHint/FormatHint'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonStorePorts'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'

interface Formattable {
  readonly file: LoadedSide
  readonly kind: FormatHint['kind']
  readonly content: string
}

// The hint of a side, where what it found parses.
function hintOf(self: ComparisonSelf, side: SideName): FormatHint | null {
  const hint = side === 'left' ? self.leftFormatHint() : self.rightFormatHint()
  return hint?.isValid === true ? hint : null
}

// A side that can be formatted: it holds text, and its hint parsed.
function formattableSide(self: ComparisonSelf, side: SideName): Formattable | null {
  const file = self[side]
  const hint = hintOf(self, side)
  const content: unknown = file?.content
  if (!file || !hint || typeof content !== 'string') return null
  return { file, kind: hint.kind, content }
}

export function formatActions(
  ports: ComparisonStorePorts
): FormatActions & ThisType<ComparisonSelf> {
  return {
    // One side pretty-printed in place. What the file held is kept beside
    // it, as what a change on disk is measured against.
    formatSide(side): void {
      const found = formattableSide(this, side)
      if (!found) return
      const pretty = ports.formatter.pretty(found.kind, found.content)
      this[side] = { ...found.file, content: pretty, edited: true, diskContent: found.content }
      this.diffSaved = false
    },
    formatBoth(): void {
      this.formatSide('left')
      this.formatSide('right')
    },
    // The offer stays gone until that side's content changes.
    dismissFormatHint(side): void {
      this.dismissedFormatHint[side] = this[side]?.content ?? null
    },
    dismissFormatHints(sides): void {
      for (const side of sides) this.dismissFormatHint(side)
    }
  }
}

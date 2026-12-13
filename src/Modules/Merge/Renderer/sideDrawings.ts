import type { Region } from '../Domain/Region/Region'
import type { Span } from '../Domain/Pane/Span'
import { wordTints } from '../Domain/Region/wordTints'
import type { Decoration } from './Decoration'
import type { RulerColors } from './rulerColors'

type Side = 'ours' | 'theirs'

// Each side keeps a colour of its own: the middle's is about state. There is
// no mark in the gutter to take a side with: that is a real button on the
// pane's inner edge, which the keyboard can reach.
function band(span: Span, side: Side, colors: RulerColors): Decoration {
  const lines = {
    startLineNumber: span.line,
    startColumn: 1,
    endLineNumber: span.line + span.count - 1
  }
  return {
    range: { ...lines, endColumn: 1 },
    options: {
      isWholeLine: true,
      className: `merge-side-${side}`,
      edgeClassName: `merge-edge-${side}`,
      rulerColor: colors[side]
    }
  }
}

function tints(span: Span, region: Region | undefined, side: Side): Decoration[] {
  return wordTints(region)[side].map(({ row, span: [from, until] }) => {
    const line = span.line + row
    return {
      range: { startLineNumber: line, startColumn: from, endLineNumber: line, endColumn: until },
      options: { className: `merge-word merge-word-${side}`, isFixedAtEdges: true }
    }
  })
}

// What a side pane draws: a band beside each region it holds, and inside it
// the columns that differ from the other side.
export function sideDrawings(
  ...[spans, regions, side, colors]: [
    readonly (Span | null)[],
    readonly Region[],
    Side,
    RulerColors
  ]
): Decoration[] {
  return spans.flatMap((span, index) =>
    span === null ? [] : [band(span, side, colors), ...tints(span, regions[index], side)]
  )
}

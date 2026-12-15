import type { Span } from './Span'

// Half a button's height, so one that straddles the top edge still reads as
// one to press.
const BLEED = 10

export interface TakeButton {
  readonly index: number
  readonly top: number
  readonly isDim: boolean
}

export interface Viewport {
  readonly spans: readonly (Span | null)[] | null | undefined
  readonly topOf: (line: number) => number
  readonly scrollTop: number
  readonly height: number
  // The region the reader is on.
  readonly current: number
}

// Where a side's take buttons sit: one for each region the side holds, at
// the top of its band. One outside the pane is left out: it would still be
// in the page and still take the focus.
export function takeButtons({ spans, topOf, scrollTop, height, current }: Viewport): TakeButton[] {
  return (spans ?? []).flatMap((span, index) => {
    if (span === null) return []
    const top = Math.round(topOf(span.line) - scrollTop)
    return top < -BLEED || top > height ? [] : [{ index, top, isDim: index !== current }]
  })
}

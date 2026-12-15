// Kept clear of the window's edge: the OS drew its own tips inside the
// screen, and a sidebar row's tip is long enough to run off both edges.
const MARGIN = 8
const GAP = 6

interface Box {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

const pixels = (size: number): string => `${String(Math.round(size))}px`

const shiftOf = (bubble: Box, width: number): number => {
  if (bubble.left < MARGIN) return MARGIN - bubble.left
  return bubble.right > width - MARGIN ? width - MARGIN - bubble.right : 0
}

// Under its anchor; once the bubble is drawn and measured, nudged back
// inside the window, and above the anchor where there is no room below.
export function tooltipStyle(
  ...[anchor, bubble, stage]: [Box, Box | null, { readonly width: number; readonly height: number }]
): { left: string; top: string } {
  const middle = anchor.left + anchor.width / 2
  if (!bubble) return { left: pixels(middle), top: pixels(anchor.bottom + GAP) }
  const isFlipped = bubble.bottom > stage.height - MARGIN
  return {
    left: pixels(middle + shiftOf(bubble, stage.width)),
    top: pixels(isFlipped ? anchor.top - bubble.height - GAP : anchor.bottom + GAP)
  }
}

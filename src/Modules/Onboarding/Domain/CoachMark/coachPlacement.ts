import { COACH_WIDTH } from './coachWidth'

const GAP = 14
const EDGE = 8
const POINTER_INSET = 18
const RIGHT_LEAD = 26
// Past a typed line like the Snippets tour's sample, so the mark never
// covers it.
const INSIDE_LEAD = 420

interface Rect {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

interface Placing {
  readonly rect: Rect
  readonly side?: string | undefined
  readonly height: number
  readonly stage: { readonly w: number; readonly h: number }
}

export interface Placed {
  readonly left: number
  readonly top: number
  readonly pointer: 'up' | 'down' | 'left' | 'none'
  readonly offset: number
}

const within = (...[asked, least, most]: [number, number, number]): number =>
  Math.max(least, Math.min(most, asked))

function inside(rect: Rect): Placed {
  const left = within(rect.x + INSIDE_LEAD, rect.x + EDGE, rect.x + rect.w - COACH_WIDTH - GAP)
  return { left, top: rect.y + EDGE, pointer: 'left', offset: POINTER_INSET }
}

// Low in the zone, clear of the slot and the hint a pane centres.
const inZone = ({ rect, height }: Placing): Placed => ({
  left: rect.x + (rect.w - COACH_WIDTH) / 2,
  top: rect.y + (rect.h * 3) / 4 - height / 2,
  pointer: 'none',
  offset: 0
})

function toRight({ rect, height, stage }: Placing): Placed {
  const middle = rect.y + rect.h / 2
  const top = within(middle - RIGHT_LEAD, EDGE, Math.max(EDGE, stage.h - height - EDGE))
  const offset = within(
    middle - top,
    POINTER_INSET,
    Math.max(POINTER_INSET, height - POINTER_INSET)
  )
  return { left: rect.x + rect.w + GAP, top, pointer: 'left', offset }
}

function aboveOrBelow({ rect, side, height, stage }: Placing): Placed {
  const middle = rect.x + rect.w / 2
  const left = within(middle - COACH_WIDTH / 2, EDGE, Math.max(EDGE, stage.w - COACH_WIDTH - EDGE))
  const offset = within(middle - left, POINTER_INSET, COACH_WIDTH - POINTER_INSET)
  return side === 'top'
    ? { left, top: rect.y - height - GAP, pointer: 'down', offset }
    : { left, top: rect.y + rect.h + GAP, pointer: 'up', offset }
}

const BY_SIDE: Readonly<Record<string, (placing: Placing) => Placed>> = {
  inside: ({ rect }) => inside(rect),
  zone: inZone,
  right: toRight
}

// Where a coach mark sits beside its target, and where along its edge
// the pointer meets the target's middle.
export function coachPlacement(placing: Placing): Placed {
  return (BY_SIDE[placing.side ?? ''] ?? aboveOrBelow)(placing)
}

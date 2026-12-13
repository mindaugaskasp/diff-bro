import type { SlicePlan } from './SlicePlan'
import { sliceHeights } from './sliceHeights'

export interface SliceRequest {
  // The whole view's height: it is what the scroll stops at, and part of
  // a view near its end is reached only by that stop.
  readonly contentHeight: number
  readonly viewportHeight: number
  readonly maxHeight?: number | undefined
  // The part to take, in pixels of the content; the whole view without.
  readonly from?: number | undefined
  readonly to?: number | undefined
}

const NO_SHOTS: SlicePlan = { slices: [], isTruncated: false }

const within = (stated: number, least: number, most: number): number =>
  Math.min(Math.max(stated, least), most)

// A view taller than its pane as shots one after another, to be joined
// into one tall picture. A camera sees only what is drawn, and a viewer
// keeps no lines that are out of sight, so one shot can never be taller
// than the pane: scrolling is the only way to the rest.
export function planSlices(asked: SliceRequest): SlicePlan {
  const { contentHeight, viewportHeight, maxHeight = Infinity } = asked
  if (!(contentHeight > 0) || !(viewportHeight > 0)) return NO_SHOTS
  const start = within(asked.from ?? 0, 0, contentHeight)
  const available = within(asked.to ?? contentHeight, start, contentHeight) - start
  const maxScroll = Math.max(0, contentHeight - viewportHeight)
  let reached = start
  const slices = sliceHeights(Math.min(available, maxHeight), viewportHeight).map((height) => {
    const scrollTop = Math.min(reached, maxScroll)
    const slice = { scrollTop, offsetY: reached - scrollTop, height }
    reached += height
    return slice
  })
  return { slices, isTruncated: available > maxHeight }
}

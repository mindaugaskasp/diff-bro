import { MIN_PANE } from './minPane'

// A divider moves inside the pair of panes it separates; the third keeps its
// width.
export function dividerAt(pair: number, place: number): number {
  return Math.min(Math.max(place, MIN_PANE), pair - MIN_PANE)
}

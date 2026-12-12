import type { Panes, Side } from './Panes'

const SIDES: readonly Side[] = ['ours', 'merged', 'theirs']

// One pane scrolled; the others follow. The panes line up by scroll position
// and not line for line: the sides are whole files whose lines stop matching
// the result's as soon as a region is answered.
export function syncScroll(panes: Panes, from: Side): void {
  const source = panes.editors[from]
  if (panes.isSyncing || !source) return
  Object.assign(panes, { isSyncing: true })
  for (const side of SIDES.filter((other) => other !== from)) {
    panes.editors[side]?.scrollTo(source.scrollTop())
  }
  Object.assign(panes, { isSyncing: false })
}

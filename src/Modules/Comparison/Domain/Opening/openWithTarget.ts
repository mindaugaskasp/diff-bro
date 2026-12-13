export interface OpenTarget {
  readonly isNewTab: boolean
  readonly side: 'left' | 'right'
}

export interface OpenTab {
  // The tab on screen is one this flow opened.
  readonly isOpenWithTab: boolean
  readonly hasLeft: boolean
  readonly hasRight: boolean
}

const NEW_TAB: OpenTarget = { isNewTab: true, side: 'left' }

// Where the next file opened from outside goes: the left, then the right,
// then a new tab. Worked out and never counted: a counter is wrong for
// good once a tab is closed or a file dropped between two opens. Only a
// tab this flow opened carries on: filling the right of a comparison set
// up by hand would write over the reader's work.
export function openWithTarget(tab: OpenTab): OpenTarget {
  if (!tab.isOpenWithTab) return NEW_TAB
  if (!tab.hasLeft) return { isNewTab: false, side: 'left' }
  return tab.hasRight ? NEW_TAB : { isNewTab: false, side: 'right' }
}

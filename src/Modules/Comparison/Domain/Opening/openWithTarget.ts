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

// Worked out, never counted: a counter goes wrong for good once a tab closes.
export function openWithTarget(tab: OpenTab): OpenTarget {
  if (!tab.isOpenWithTab) return NEW_TAB
  if (!tab.hasLeft) return { isNewTab: false, side: 'left' }
  return tab.hasRight ? NEW_TAB : { isNewTab: false, side: 'right' }
}

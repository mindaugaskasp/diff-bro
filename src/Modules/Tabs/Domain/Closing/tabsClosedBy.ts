import type { TAB_MENU_ACTIONS } from '../Menu/tabMenuActions'

export type TabMenuAction = (typeof TAB_MENU_ACTIONS)[number]

// The tabs an action takes, by the place of the one the menu is of.
function takenBy<TTab>(...[action, tabs, place]: [string, readonly TTab[], number]): TTab[] {
  if (action === 'close') return tabs.slice(place, place + 1)
  if (action === 'close-others') return tabs.filter((_tab, other) => other !== place)
  if (action === 'close-left') return tabs.slice(0, place)
  if (action === 'close-right') return tabs.slice(place + 1)
  return action === 'close-all' ? [...tabs] : []
}

// The tabs an action of the menu would close, in the strip's order: none
// for an action that is not one, or a tab no longer open.
export function tabsClosedBy<TTab extends { readonly id: string }>(
  ...[tabs, anchorId, action]: [readonly TTab[] | null | undefined, string | null, string]
): TTab[] {
  const strip = tabs ?? []
  const place = strip.findIndex((tab) => tab.id === anchorId)
  return place === -1 ? [] : takenBy(action, strip, place)
}

import { TAB_MENU_ACTIONS } from './tabMenuActions'
import { type TabMenuAction, tabsClosedBy } from '../Closing/tabsClosedBy'

export interface TabMenuItem {
  readonly action?: TabMenuAction
  readonly labelKey?: string
  readonly isEnabled?: boolean
  readonly isSeparator?: boolean
}

const LABEL_KEYS: Readonly<Record<TabMenuAction, string>> = {
  close: 'tabMenu.close',
  'close-others': 'tabMenu.closeOthers',
  'close-left': 'tabMenu.closeLeft',
  'close-right': 'tabMenu.closeRight',
  'close-all': 'tabMenu.closeAll'
}

// The menu of one tab. Every action is always there: one that went away
// would move those under it, and the same press would do another thing.
// An action is on where it would close something, which is worked out
// and never said.
export function tabMenuItems(
  tabs: readonly { readonly id: string }[] | null | undefined,
  anchorId: string | null
): TabMenuItem[] {
  if (!(tabs ?? []).some((tab) => tab.id === anchorId)) return []
  return TAB_MENU_ACTIONS.flatMap((action) => {
    const isEnabled = tabsClosedBy(tabs, anchorId, action).length > 0
    const entry = { action, labelKey: LABEL_KEYS[action], isEnabled }
    return action === 'close-all' ? [{ isSeparator: true }, entry] : [entry]
  })
}

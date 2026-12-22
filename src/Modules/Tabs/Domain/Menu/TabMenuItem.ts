import type { TabMenuAction } from '../Closing/tabsClosedBy'

export interface TabMenuItem {
  readonly action?: TabMenuAction
  readonly labelKey?: string
  readonly isEnabled?: boolean
  readonly isSeparator?: boolean
}

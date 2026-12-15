import type { TabLike } from '../Tab/DiffTab'
import { MAX_TABS } from './maxTabs'

// Why no more tabs can be opened, as a message and what it counts: the
// count of tabs, or what the tabs hold.
export function tabsFullNotice(tabs: readonly TabLike[] | null | undefined): {
  key: string
  count: number
} {
  const isCountFull = (tabs?.length ?? 0) >= MAX_TABS
  return { key: isCountFull ? 'tabNotices.mostAtOnce' : 'tabNotices.windowFull', count: MAX_TABS }
}

import type { TabLike } from '../Tab/DiffTab'
import { MAX_LIVE_CHARS } from './maxLiveChars'
import { MAX_TABS } from './maxTabs'
import { tabsCost } from './tabsCost'

// Whether another tab may open: under the count, and under what one
// window can hold.
export function canAddTab(tabs: readonly TabLike[] | null | undefined): boolean {
  return (tabs?.length ?? 0) < MAX_TABS && tabsCost(tabs) < MAX_LIVE_CHARS
}

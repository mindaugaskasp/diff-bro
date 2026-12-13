import { t } from '../../../../Shared/Ui/Locale/t'
import type { TabLike } from '../../Domain/Tab/DiffTab'
import { tabsFullNotice } from '../../Domain/Capacity/tabsFullNotice'

// Why no more tabs can be opened, in words.
export function tabsFullText(tabs: readonly TabLike[] | null | undefined): string {
  const { key, count } = tabsFullNotice(tabs)
  return t(key, { count })
}

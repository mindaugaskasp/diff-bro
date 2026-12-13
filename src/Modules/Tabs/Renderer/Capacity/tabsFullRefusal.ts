import { t } from '../../../../Shared/Ui/Locale/t'
import type { TabLike } from '../../Domain/Tab/DiffTab'
import { tabsFullText } from './tabsFullText'

// What is said when a tab is asked for and none can be had.
export function tabsFullRefusal(tabs: readonly TabLike[] | null | undefined): string {
  return t('tabNotices.closeOneFirst', { reason: tabsFullText(tabs) })
}

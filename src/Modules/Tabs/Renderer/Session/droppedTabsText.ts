import { t } from '../../../../Shared/Ui/Locale/t'

// What is said of comparisons too large to come back at the next launch:
// saving one is the way to keep it.
export function droppedTabsText(count: number): string {
  return t('tabNotices.tooLargeToReopen', { count }, count)
}

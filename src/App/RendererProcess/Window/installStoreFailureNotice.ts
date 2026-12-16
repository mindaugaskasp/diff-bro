import type { Pinia } from 'pinia'
import { t } from '../../../Shared/Ui/Locale/t'
import { STORE_FAILURES } from '../Persistence/storeFailures'
import { useUiStore } from './useUiStore'

// A change the data folder refused is said so, after whatever the store claimed.
export function installStoreFailureNotice(pinia: Pinia): void {
  STORE_FAILURES.listen(() => {
    useUiStore(pinia).showSidebarNotice(t('storeNotices.notSaved'))
  })
}

import type { Ref } from 'vue'
import { appUpdateNews } from './appUpdateNews'
import type { TabsStore } from '../Store/TabsStore'

// A newer build is under the running app. Restarting into it keeps the
// open tabs; a snippet's draft is no part of the session, so one with
// unsaved changes is put in front and the restart waits.
export function useAppUpdated(
  store: TabsStore,
  relaunch: () => Promise<unknown>
): {
  version: Ref<string | null>
  isBlocked: Ref<boolean>
  restart: () => Promise<void>
  dismiss: () => void
} {
  const { version, isBlocked } = appUpdateNews
  return {
    version,
    isBlocked,
    restart: async (): Promise<void> => {
      const draft = store.tabs.find((tab) => tab.kind === 'snippet' && store.isUnsaved(tab))
      if (draft) {
        store.activate(draft.id)
        isBlocked.value = true
        return
      }
      await store.saveSession()
      await relaunch()
    },
    dismiss: (): void => {
      version.value = null
      isBlocked.value = false
    }
  }
}

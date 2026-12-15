import { isSnippetTab } from '../../../Modules/Tabs/renderer'
import { t } from '../../../Shared/Ui/Locale/t'
import { fieldOf } from '../WindowApi/fieldOf'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useTabsStore } from '../Tabs/useTabsStore'

export interface FolderMove {
  readonly choose: () => Promise<void>
  readonly reset: () => Promise<void>
}

// Settings ▸ Storage: move the data folder, then restart into it. Snippet drafts
// are not part of the session, so one with unsaved edits blocks the move.
export function useStorageFolderMove(): FolderMove {
  const tabs = useTabsStore()
  const move = async (pick: () => Promise<unknown>): Promise<void> => {
    const draft = tabs.tabs.find((tab) => isSnippetTab(tab) && tabs.isUnsaved(tab))
    if (draft) {
      tabs.activate(draft.id)
      useDiffStore().showNotice(t('appUpdatedNotice.saveSnippetFirst'))
      return
    }
    if (fieldOf(await pick(), 'ok') !== true) return
    await tabs.saveSession()
    await window.api.relaunch()
  }
  return {
    choose: async () => move(async () => window.api.dataDirChoose()),
    reset: async () => move(async () => window.api.dataDirReset())
  }
}

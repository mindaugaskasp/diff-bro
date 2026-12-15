import { cameraScroller } from '../../../Modules/ImageExport/renderer'
import { type TabsPorts, createTabsStore } from '../../../Modules/Tabs/renderer'
import { storedText } from '../Persistence/storedText'
import { storeText } from '../Persistence/storeText'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useDiffStore } from '../Comparison/useDiffStore'
import { vaultStore } from '../Vault/vaultStoreRef'

// What the comparison does that brings a file or text into it: with a
// snippet in front, those belong to a comparison tab.
const LOADING: ReadonlySet<string> = new Set<string>([
  'pick',
  'drop',
  'dropFiles',
  'dropSnippets',
  'receive',
  'receivePasteFile',
  'pastePickFile',
  'togglePasteMode'
] satisfies (keyof ReturnType<typeof useDiffStore>)[])

// A tab's comparison, as the comparison's store takes one back.
const fieldsOf = (snapshot: object): object => snapshot

const tabDocument: TabsPorts['document'] = {
  snapshot: () => useDiffStore().snapshot(),
  restore: (snapshot): void => {
    useDiffStore().restore(fieldsOf(snapshot))
  },
  isSaved: () => useDiffStore().diffSaved,
  markSaved: (isSaved): void => {
    useDiffStore().diffSaved = isSaved
  },
  showPasteInputs: (): void => {
    useDiffStore().mode = 'paste'
  },
  onCleared: (listener): void => {
    useDiffStore().$onAction(({ name, after }) => {
      if (name === 'clear') after(listener)
    })
  },
  onLoading: (listener): void => {
    useDiffStore().$onAction(({ name }) => {
      if (LOADING.has(name)) listener()
    })
  }
}

// A request main refuses for its shape is no key, never a rejection: the
// stored session is kept.
const tabVault: TabsPorts['vault'] = {
  seal: async (text, aad) => {
    try {
      const sealed = await window.api.sealText({ plaintext: text, aad })
      return sealed.ok ? sealed.value : null
    } catch {
      return null
    }
  },
  open: async (box, aad) => {
    try {
      const opened = await window.api.openText({ box, aad })
      return opened.ok ? { text: opened.value } : null
    } catch {
      return null
    }
  }
}

export const useTabsStore = createTabsStore({
  document: tabDocument,
  notify: (text): void => {
    useDiffStore().showNotice(text)
  },
  scrollTop: () => cameraScroller.current()?.scrollTop() ?? 0,
  renameEntry: (entryId, name): void => {
    vaultStore().rename(entryId, name)
  },
  settings: {
    shouldCloseOldest: () => useSettingsStore().autoCloseOldest,
    shouldRestoreSession: () => useSettingsStore().restoreSession,
    setRestoreSession: (isOn): void => {
      useSettingsStore().setRestoreSession(isOn)
    }
  },
  vault: tabVault,
  storage: {
    storedText: (): unknown => storedText('session'),
    store: (text): void => {
      storeText('session', text)
    }
  }
})

import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { blankSnapshot } from '../../../../../src/Modules/Tabs/Domain/Tab/blankSnapshot'
import type { TabSnapshot } from '../../../../../src/Modules/Tabs/Domain/Tab/TabSnapshot'
import { createTabsStore } from '../../../../../src/Modules/Tabs/Renderer/Store/createTabsStore'
import type { TabsStore } from '../../../../../src/Modules/Tabs/Renderer/Store/TabsStore'

export interface TabsDesk {
  readonly store: TabsStore
  // The comparison on screen.
  readonly live: { snapshot: TabSnapshot; isSaved: boolean }
  readonly stored: { text: string | null }
}

// Two files side by side, as a comparison opened into a tab holds them.
export const pairOf = (left: string, right: string): TabSnapshot => ({
  ...blankSnapshot(),
  left: { name: left, path: `/tmp/${left}`, content: 'x' },
  right: { name: right, path: `/tmp/${right}`, content: 'y' }
})

// A tabs store over a comparison on screen and a session store of its own.
export function tabsStoreOver(shouldCloseOldest = false): TabsDesk {
  // Reactive, as the comparison on screen is: the strip follows what it holds.
  const live = reactive({ snapshot: blankSnapshot(), isSaved: false })
  const stored: TabsDesk['stored'] = { text: null }
  setActivePinia(createPinia())
  const store = createTabsStore({
    document: {
      snapshot: () => live.snapshot,
      restore: (snapshot): void => {
        live.snapshot = snapshot
      },
      isSaved: () => live.isSaved,
      markSaved: (isSaved): void => {
        live.isSaved = isSaved
      },
      showPasteInputs: (): void => undefined,
      onCleared: (): void => undefined,
      onLoading: (): void => undefined
    },
    notify: (): void => undefined,
    scrollTop: () => 0,
    renameEntry: (): void => undefined,
    settings: {
      shouldCloseOldest: () => shouldCloseOldest,
      shouldRestoreSession: () => true,
      setRestoreSession: (): void => undefined
    },
    vault: {
      seal: async (text) => Promise.resolve({ iv: 'iv', data: text }),
      open: async (box) => Promise.resolve({ text: box.data })
    },
    storage: {
      storedText: () => stored.text,
      store: (text): void => {
        stored.text = text
      }
    }
  })()
  return { store, live, stored }
}

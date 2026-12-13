import { createImageExportStore } from '../../Modules/ImageExport/renderer'
import { isSecret, languageOf } from '../../Modules/Snippets/renderer'
import { useSettingsStore } from '../../renderer/src/stores/settingsStore.js'
import { photographedComparison } from './photographedComparison'
import { useDiffStore } from './useDiffStore'
import { useSnippetStore } from './useSnippetStore'
import { useVaultStore } from './useVaultStore'

// The settings store, by a field: its type is inferred from JavaScript.
const settingOf = (name: string): unknown => Reflect.get(useSettingsStore(), name)

export const useImageExportStore = createImageExportStore({
  comparison: () => photographedComparison(useDiffStore()),
  savedDiffs: {
    nameOf: (id) => useVaultStore().entries.find((entry) => entry.id === id)?.name ?? null,
    load: async (id) => useVaultStore().load(id)
  },
  snippets: {
    entryOf: (id) => {
      const entry = useSnippetStore().entries.find((kept) => kept.id === id)
      return entry
        ? { name: entry.name, language: languageOf(entry), isSecret: isSecret(entry) }
        : null
    },
    load: async (id) => useSnippetStore().load(id)
  },
  settings: {
    isShutterOn: () => settingOf('shutterSound') === true,
    maxHeight: () => Number(settingOf('maxExportHeightPx'))
  },
  get camera() {
    return window.api
  },
  page: () => document,
  frames: () => window,
  notify: (text): void => {
    useDiffStore().showNotice(text)
  }
})

import { createImageExportStore } from '../../../Modules/ImageExport/renderer'
import { isSecret, languageOf } from '../../../Modules/Snippets/renderer'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { photographedComparison } from './photographedComparison'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useVaultStore } from '../Vault/useVaultStore'

export const useImageExportStore = createImageExportStore({
  comparison: () => photographedComparison(useDiffStore()),
  savedDiffs: {
    nameOf: (id) => useVaultStore().entries.find((entry) => entry.id === id)?.name ?? null,
    isExpired: (id) =>
      useVaultStore().entries.some(
        (entry) => entry.id === id && entry.expiresAt !== null && entry.expiresAt <= Date.now()
      ),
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
    isShutterOn: () => useSettingsStore().shutterSound,
    maxHeight: () => useSettingsStore().maxExportHeightPx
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

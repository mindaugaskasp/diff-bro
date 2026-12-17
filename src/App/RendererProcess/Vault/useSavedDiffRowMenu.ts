import { type ComputedRef, computed } from 'vue'
import type { RowMenuEntry } from '../../../Shared/Ui/Menu/RowMenuEntry'
import { useImageExportStore } from '../ImageExport/useImageExportStore'
import { useShareStore } from '../Sharing/useShareStore'
import { revealStore } from './revealStore'
import { savedDiffMenuEntries } from './savedDiffMenuEntries'
import { useVaultStore } from './useVaultStore'

function actionsFor(id: string, name: string): Readonly<Record<string, () => unknown>> {
  const vault = useVaultStore()
  return {
    favorite: (): void => {
      vault.toggleFavorite(id)
    },
    share: (): void => {
      useShareStore().shareEntry(id)
    },
    retag: (): void => {
      vault.requestRetag(id)
    },
    image: () => useImageExportStore().exportSaved(id),
    reveal: (): void => {
      revealStore('vault')
    },
    delete: (): void => {
      vault.requestDelete(id, name)
    }
  }
}

export function useSavedDiffRowMenu(id: () => string): {
  entries: ComputedRef<RowMenuEntry[]>
  pick: (action: string) => void
} {
  const vault = useVaultStore()
  const entry = computed(() => vault.entries.find((kept) => kept.id === id()))
  return {
    entries: computed(() => (entry.value ? savedDiffMenuEntries(entry.value) : [])),
    pick: (action): void => {
      if (entry.value) void actionsFor(id(), entry.value.name)[action]?.()
    }
  }
}

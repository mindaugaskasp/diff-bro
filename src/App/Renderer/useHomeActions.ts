import { useCommands } from '../../renderer/src/composables/useCommands.js'
import { openSavedDiff } from '../../renderer/src/composables/useSavedDiffOpen.js'
import { t } from '../../Shared/Ui/t'
import { useDiffStore } from './useDiffStore'
import { useSnippetStore } from './useSnippetStore'
import { useVaultStore } from './useVaultStore'

interface HomeRow {
  readonly kind: string
  readonly id: string
  readonly name?: string
  readonly action?: string
}

// Each Home row opens and deletes the way its own panel's row does, so the
// two cannot drift; tools are not deletable.
export function useHomeActions(): {
  openItem: (row: HomeRow) => Promise<void>
  deleteItem: (row: HomeRow) => void
} {
  const { run } = useCommands()
  const snippets = useSnippetStore()
  const comparison = useDiffStore()
  const openItem = async (row: HomeRow): Promise<void> => {
    if (row.kind === 'tool') {
      run(row.action)
      return
    }
    if (row.kind === 'snippet') snippets.editingSnippet = { id: row.id }
    else if (!(await openSavedDiff(row.id)))
      comparison.showNotice(t('savedDiffRow.expiredOrUndecryptable'))
  }
  const deleteItem = (row: HomeRow): void => {
    if (row.kind === 'snippet') snippets.requestDelete('snippet', row.id, row.name ?? '')
    else if (row.kind === 'diff' || row.kind === 'received')
      useVaultStore().requestDelete(row.id, row.name ?? '')
  }
  return { openItem, deleteItem }
}

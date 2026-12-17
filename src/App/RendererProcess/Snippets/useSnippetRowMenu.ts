import { type ComputedRef, computed } from 'vue'
import { SNIPPET_FILE_ERROR_KEYS, snippetFile } from '../../../Modules/Clipboard/renderer'
import {
  isSecret,
  languageOf,
  pickedRowColor,
  snippetMenuEntries
} from '../../../Modules/Snippets/renderer'
import { t } from '../../../Shared/Ui/Locale/t'
import type { RowMenuEntry } from '../../../Shared/Ui/Menu/RowMenuEntry'
import { exportSnippetFile } from '../Clipboard/exportSnippetFile'
import { useLanStore } from '../LAN/useLanStore'
import { useShareStore } from '../Sharing/useShareStore'
import { useUiStore } from '../Window/useUiStore'
import { useSnippetRowActions } from './snippetComposables'
import { useSnippetStore } from './useSnippetStore'

type Entry = ReturnType<typeof useSnippetStore>['entries'][number]

const COLOR_PICK = 'color:'

// The row as a file, or null once the reader was told why it cannot leave.
async function fileOf(id: string, entry: Entry): Promise<{ name: string; content: string } | null> {
  const content = (await useSnippetStore().load(id)) ?? ''
  const file = snippetFile({
    name: entry.name,
    content,
    isSecret: isSecret(entry),
    lang: languageOf(entry)
  })
  if (!('error' in file)) return file
  useUiStore().showSidebarNotice(t(SNIPPET_FILE_ERROR_KEYS[file.error]))
  return null
}

function actionsFor(id: string, entry: Entry): Readonly<Record<string, () => unknown>> {
  const store = useSnippetStore()
  const { copySnippet, viewDiagram } = useSnippetRowActions(() => entry)
  return {
    copy: copySnippet,
    diagram: viewDiagram,
    favorite: (): void => {
      store.toggleFavorite(id)
    },
    share: async (): Promise<void> => {
      const file = await fileOf(id, entry)
      if (file)
        useShareStore().shareSnippet({
          id,
          name: entry.name,
          content: file.content,
          language: languageOf(entry)
        })
    },
    export: async (): Promise<void> => {
      const file = await fileOf(id, entry)
      if (file) await exportSnippetFile(file)
    },
    secret: (): Promise<void> => store.setSnippetSecret(id, !isSecret(entry)),
    delete: (): void => {
      store.requestDelete('snippet', id, entry.name)
    }
  }
}

export function useSnippetRowMenu(id: () => string): {
  entries: ComputedRef<RowMenuEntry[]>
  pick: (action: string) => void
} {
  const store = useSnippetStore()
  const entry = computed(() => store.entries.find((kept) => kept.id === id()))
  const entries = computed(() =>
    entry.value ? snippetMenuEntries(entry.value, { isShareOffered: useLanStore().isActive() }) : []
  )
  const pick = (action: string): void => {
    const row = entry.value
    if (!row) return
    if (action.startsWith(COLOR_PICK))
      store.setSnippetColor(id(), pickedRowColor(row.color, action.slice(COLOR_PICK.length)))
    else void actionsFor(id(), row)[action]?.()
  }
  return { entries, pick }
}

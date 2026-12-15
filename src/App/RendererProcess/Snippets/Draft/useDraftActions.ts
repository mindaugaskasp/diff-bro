import { type ComputedRef, type Ref, computed } from 'vue'
import { repairMermaid } from '../../../../Modules/Comparison/renderer'
import { t } from '../../../../Shared/Ui/Locale/t'
import { useUiStore } from '../../Window/useUiStore'
import { hasCopiedContent } from './hasCopiedContent'
import type { SnippetEditing } from './SnippetEditing'
import { useDiffStore } from '../../Comparison/useDiffStore'
import { useImageExportStore } from '../../ImageExport/useImageExportStore'

interface ActionWiring {
  readonly editing: SnippetEditing
  readonly name: Readonly<Ref<string>>
  readonly content: Ref<string>
  readonly language: Readonly<Ref<string>>
  readonly startEditing: () => void
}

interface MermaidShell {
  openMermaid(name: string, code: string, theme?: string): void
}

const mermaidShell = (): MermaidShell => useUiStore()

// A repair's effect is often invisible, so it says either way.
function repairOf(wiring: ActionWiring, canRepair: ComputedRef<boolean>): () => void {
  return (): void => {
    if (!canRepair.value) return
    const next = repairMermaid(wiring.content.value)
    const isSame = next === wiring.content.value
    useDiffStore().showNotice(
      t(isSame ? 'snippetDocument.nothingToRepair' : 'snippetDocument.repaired')
    )
    Object.assign(wiring.content, { value: next })
  }
}

interface Actions {
  canRepair: ComputedRef<boolean>
  repairDiagram: () => void
  replaceContent: (text: string) => void
  hasCopiedContent: () => Promise<boolean>
  captureImage: () => void
  expandDiagram: (theme?: string) => void
}

function handOnActions({
  editing,
  name,
  content,
  language
}: ActionWiring): Pick<Actions, 'hasCopiedContent' | 'captureImage' | 'expandDiagram'> {
  return {
    hasCopiedContent: async () =>
      hasCopiedContent({
        name: name.value,
        content: content.value,
        language: language.value,
        snippetId: editing.id
      }),
    captureImage: (): void => {
      if (editing.id) void useImageExportStore().exportSnippet(editing.id)
    },
    expandDiagram: (theme = ''): void => {
      if (!content.value.trim()) return
      mermaidShell().openMermaid(
        name.value.trim() || t('snippetDocument.untitledDiagram'),
        content.value,
        theme
      )
    }
  }
}

// What the snippet document does with its text beyond editing it.
export function useDraftActions(wiring: ActionWiring): Actions {
  const canRepair = computed(
    () => wiring.language.value === 'mermaid' && wiring.content.value.trim() !== ''
  )
  return {
    canRepair,
    repairDiagram: repairOf(wiring, canRepair),
    replaceContent: (text): void => {
      wiring.startEditing()
      Object.assign(wiring.content, { value: text })
    },
    ...handOnActions(wiring)
  }
}

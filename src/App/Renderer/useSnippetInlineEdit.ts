import { type ComputedRef, type Ref, computed, nextTick, onMounted, watch } from 'vue'
import { useInlineEdit, useSnippetAutosave } from '../../Modules/Tabs/renderer'
import { useUiStore } from '../../renderer/src/stores/uiStore.js'
import type { useSnippetDraft } from './useSnippetDraft'
import { useTabsStore } from './useTabsStore'

type Draft = ReturnType<typeof useSnippetDraft>

interface InlineWiring {
  readonly draft: Draft
  readonly tab: { readonly id: string }
  readonly head: Readonly<Ref<{ focusName: () => void; focusTags: () => void } | null>>
  readonly save: () => void
  readonly onDropFile: (dropped: DragEvent) => unknown
}

interface SaveRequests {
  readonly snippetSaveRequest: number
}

const requestShell = (): SaveRequests => useUiStore()

const canSaveOf = (draft: Draft): ComputedRef<boolean> =>
  computed(
    () =>
      draft.name.value.trim() !== '' &&
      draft.content.value.trim() !== '' &&
      !draft.saving.value &&
      (draft.isDirty.value || draft.isNew.value)
  )

// Cmd+S saves the tab in front; a new unnamed draft in front starts on its
// name; one that exists saves itself while it is edited.
function followSaves(wiring: InlineWiring, canSave: ComputedRef<boolean>): void {
  const tabs = useTabsStore()
  const { draft, tab, head, save } = wiring
  const autosave = (): void => {
    void draft.save({ tags: draft.tags.value, tagColors: {} }, { auto: true })
  }
  onMounted(() => {
    if (draft.isNew.value && !draft.name.value && tabs.activeId === tab.id) head.value?.focusName()
  })
  watch(
    () => requestShell().snippetSaveRequest,
    () => {
      if (tabs.activeId === tab.id && canSave.value) save()
    }
  )
  useSnippetAutosave({
    isNew: draft.isNew,
    isDirty: draft.isDirty,
    editMode: draft.editMode,
    canSave,
    save: autosave
  })
}

interface Entries {
  editName: () => Promise<void>
  editTags: () => Promise<void>
  repair: () => void
  setLanguage: (language: string) => void
}

function entriesOf({ draft, head }: InlineWiring): Entries {
  const editThen = async (focus: (() => void) | undefined): Promise<void> => {
    draft.startEditing()
    await nextTick()
    focus?.()
  }
  return {
    editName: async () => editThen(head.value?.focusName),
    editTags: async () => editThen(head.value?.focusTags),
    repair: (): void => {
      draft.startEditing()
      draft.repairDiagram()
    },
    setLanguage: (language): void => {
      draft.startEditing()
      Object.assign(draft.chosenLanguage, { value: language })
    }
  }
}

// The snippet document's ways into editing (its content, name, tags,
// Format, syntax, a dropped file) and its way out, Escape.
export function useSnippetInlineEdit(
  wiring: InlineWiring
): ReturnType<typeof useInlineEdit> &
  Entries & { canSave: ComputedRef<boolean>; dropFile: InlineWiring['onDropFile'] } {
  const { draft } = wiring
  const canSave = canSaveOf(draft)
  followSaves(wiring, canSave)
  return {
    ...useInlineEdit({
      editMode: draft.editMode,
      isDirty: draft.isDirty,
      masked: draft.masked,
      isNew: draft.isNew
    }),
    ...entriesOf(wiring),
    canSave,
    dropFile: wiring.onDropFile
  }
}

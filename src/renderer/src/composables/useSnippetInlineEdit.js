import { computed, nextTick, onMounted, watch } from 'vue'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import { useUiStore } from '../stores/uiStore'
import { useInlineEdit } from './useInlineEdit'
import { useSnippetAutosave } from './useSnippetAutosave'

/**
 * The snippet document's ways into editing (content, name, tags, Format,
 * syntax, a dropped file), its way out (Escape), and ⌘S for the tab in front.
 * @param {object} args
 * @param {ReturnType<import('./useSnippetDraft').useSnippetDraft>} args.draft
 * @param {{ id: string }} args.tab
 * @param {import('vue').Ref<{ focusName: () => void, focusTags: () => void }|null>} args.head
 * @param {() => void} args.save
 * @param {(e: DragEvent) => void} args.onDropFile
 */
export function useSnippetInlineEdit({ draft, tab, head, save, onDropFile }) {
  const tabs = useTabsStore()
  const ui = useUiStore()
  const { onContentPointerDown, onKeydown } = useInlineEdit({
    editMode: draft.editMode,
    isDirty: draft.isDirty,
    masked: draft.masked,
    isNew: draft.isNew
  })

  const canSave = computed(
    () =>
      !!draft.name.value.trim() &&
      !!draft.content.value.trim() &&
      !draft.saving.value &&
      (draft.isDirty.value || draft.isNew.value)
  )

  onMounted(() => {
    if (draft.isNew.value && !draft.name.value && tabs.activeId === tab.id) head.value?.focusName()
  })

  async function editThen(focus) {
    draft.startEditing()
    await nextTick()
    focus?.()
  }

  watch(
    () => ui.snippetSaveRequest,
    () => tabs.activeId === tab.id && canSave.value && save()
  )
  useSnippetAutosave({
    isNew: draft.isNew,
    isDirty: draft.isDirty,
    editMode: draft.editMode,
    canSave,
    save: () => draft.save({ tags: draft.tags.value, tagColors: {} }, { auto: true })
  })

  return {
    canSave,
    onKeydown,
    onContentPointerDown,
    editName: () => editThen(() => head.value?.focusName()),
    editTags: () => editThen(() => head.value?.focusTags()),
    repair() {
      draft.startEditing()
      draft.repairDiagram()
    },
    setLanguage(value) {
      draft.startEditing()
      draft.chosenLanguage.value = value
    },
    dropFile: onDropFile
  }
}

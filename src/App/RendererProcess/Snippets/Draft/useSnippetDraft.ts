import { type Ref, ref } from 'vue'
import { draftFieldsOf } from './draftFieldsOf'
import type { SnippetEditing } from './SnippetEditing'
import { useDraftActions } from './useDraftActions'
import { useDraftBaseline } from './useDraftBaseline'
import { useDraftClose } from './useDraftClose'
import { useDraftLanguage } from './useDraftLanguage'
import { useDraftReveal } from './useDraftReveal'
import { useDraftSave } from './useDraftSave'
import { useSnippetStore } from '../useSnippetStore'
import type { DraftBaseline } from './DraftBaseline'

interface DraftHost {
  readonly editing: SnippetEditing
  readonly onClose: () => void
  readonly onSaved: (id: string | null) => void
}

type SnippetDraft = {
  isNew: Ref<boolean>
  name: Ref<string>
  content: Ref<string>
  initialTags: string[]
  editMode: Ref<boolean>
  startEditing: () => void
} & Pick<DraftBaseline, 'tags' | 'setTags' | 'isDirty'> &
  ReturnType<typeof useDraftReveal> &
  ReturnType<typeof useDraftLanguage> &
  ReturnType<typeof useDraftClose> &
  ReturnType<typeof useDraftSave> &
  ReturnType<typeof useDraftActions>

// The content arrives decrypted after the draft opens, and joins the
// baseline then.
async function loadContent(
  ...[editing, content, baseline]: [SnippetEditing, Ref<string>, DraftBaseline]
): Promise<void> {
  const text = (await useSnippetStore().load(editing.id)) ?? ''
  Object.assign(content, { value: text })
  Object.assign(baseline.baseline, { content: text })
}

// A snippet that exists opens read-only, so a glance cannot become an
// accidental edit; a new one opens for editing.
function draftCoreOf(editing: SnippetEditing): {
  isNew: Ref<boolean>
  initial: ReturnType<typeof draftFieldsOf>
  name: Ref<string>
  content: Ref<string>
  baseline: DraftBaseline
  editMode: Ref<boolean>
  startEditing: () => void
} {
  const isNew = ref(editing.id === null)
  const existing = isNew.value
    ? undefined
    : useSnippetStore().entries.find((entry) => entry.id === editing.id)
  const initial = draftFieldsOf(editing, existing)
  const name = ref(initial.name)
  const content = ref(initial.content)
  const baseline = useDraftBaseline(initial, { name, content })
  if (!isNew.value) void loadContent(editing, content, baseline)
  const editMode = ref(isNew.value)
  const startEditing = (): void => {
    editMode.value = true
  }
  return { isNew, initial, name, content, baseline, editMode, startEditing }
}

// A snippet document's draft.
export function useSnippetDraft({ editing, onClose, onSaved }: DraftHost): SnippetDraft {
  const core = draftCoreOf(editing)
  const { isNew, name, content, baseline, editMode, startEditing } = core
  const language = useDraftLanguage(core.initial.language, content)
  const { tags, setTags, isDirty } = baseline
  const chosenLanguage = language.chosenLanguage
  return {
    isNew,
    name,
    content,
    initialTags: core.initial.tags,
    editMode,
    startEditing,
    tags,
    setTags,
    isDirty,
    ...useDraftReveal(editing, isNew),
    ...language,
    ...useDraftClose(isDirty, onClose),
    ...useDraftSave({ editing, isNew, name, content, chosenLanguage, baseline, editMode, onSaved }),
    ...useDraftActions({ editing, name, content, language: language.language, startEditing })
  }
}

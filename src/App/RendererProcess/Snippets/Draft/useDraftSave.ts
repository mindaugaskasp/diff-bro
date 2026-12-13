import { type Ref, ref, watch } from 'vue'
import { expandTemplates } from '../../../../Modules/Snippets/renderer'
import { hasRefusedOversize } from './hasRefusedOversize'
import type { SnippetEditing } from './SnippetEditing'
import type { DraftBaseline } from './useDraftBaseline'
import { useSettingsStore } from '../../Settings/useSettingsStore'
import { useSnippetStore } from '../useSnippetStore'

interface TagValues {
  readonly tags: string[]
  readonly tagColors: Readonly<Record<string, string>>
}

interface SaveWiring {
  readonly editing: SnippetEditing
  readonly isNew: Ref<boolean>
  readonly name: Ref<string>
  readonly content: Readonly<Ref<string>>
  readonly chosenLanguage: Readonly<Ref<string>>
  readonly baseline: DraftBaseline
  readonly editMode: Readonly<Ref<boolean>>
  readonly onSaved: (id: string | null) => void
}

type Written = Parameters<ReturnType<typeof useSnippetStore>['create']>[0] & {
  readonly isContentChanged: boolean
}

// Whether it was written: not where the vault's key could not be had, so
// the draft stays open to try again. A new snippet becomes an existing one
// with its first save, so saving again updates it.
async function hasWritten(wiring: SaveWiring, fields: Written): Promise<boolean> {
  const store = useSnippetStore()
  if (!wiring.isNew.value) {
    await store.update(wiring.editing.id, fields)
    return true
  }
  const id = await store.create(fields)
  if (id === null) return false
  Object.assign(wiring.editing, { id })
  Object.assign(wiring.isNew, { value: false })
  return true
}

const hasAllFields = (wiring: SaveWiring, tagValues: TagValues | null): tagValues is TagValues =>
  tagValues !== null && wiring.name.value.trim() !== '' && wiring.content.value.trim() !== ''

function keepSaved(wiring: SaveWiring, tags: readonly string[]): void {
  Object.assign(wiring.baseline.baseline, {
    name: wiring.name.value,
    content: wiring.content.value,
    tags: [...tags]
  })
  wiring.baseline.setTags([...tags])
}

type Save = (
  tagValues: TagValues | null,
  options?: { readonly ['auto']?: boolean }
) => Promise<void>

const isRefused = (wiring: SaveWiring, tagValues: TagValues, isSaving: boolean): boolean =>
  !hasAllFields(wiring, tagValues) || isSaving || hasRefusedOversize(wiring.content.value)

// Resolved once, into the field too, so the editor and the library hold
// the same name: resolving on read would rename yesterday's note.
function fieldsOf(wiring: SaveWiring, tagValues: TagValues, isFreshVersion: boolean): Written {
  Object.assign(wiring.name, {
    value: expandTemplates(wiring.name.value, { locale: useSettingsStore().activeLocale })
  })
  return {
    name: wiring.name.value,
    content: wiring.content.value,
    language: wiring.chosenLanguage.value,
    isContentChanged: isFreshVersion,
    tags: tagValues.tags,
    tagColors: tagValues.tagColors
  }
}

// An editing session keeps one version however often it saves itself.
const isNewVersion = (...[isChanged, isAuto, isVersioned]: [boolean, boolean, boolean]): boolean =>
  isChanged && !(isAuto && isVersioned)

interface Settling {
  readonly wiring: SaveWiring
  readonly session: { isVersioned: boolean }
  readonly tags: readonly string[]
  readonly isChanged: boolean
  readonly isAuto: boolean
}

function settle({ wiring, session, tags, isChanged, isAuto }: Settling): void {
  if (isChanged) Object.assign(session, { isVersioned: true })
  keepSaved(wiring, tags)
  if (!isAuto) wiring.onSaved(wiring.editing.id)
}

// Saving. The tag field owns its values, and hands none where it refused
// what was typed. An editing session keeps one version however often it
// saves itself.
export function useDraftSave(wiring: SaveWiring): { saving: Ref<boolean>; save: Save } {
  const saving = ref(false)
  const session = { isVersioned: false }
  watch(wiring.editMode, () => {
    session.isVersioned = false
  })
  const save: Save = async (tagValues, options = {}) => {
    if (!tagValues || isRefused(wiring, tagValues, saving.value)) return
    const isAuto = options.auto === true
    saving.value = true
    const isChanged = wiring.content.value !== wiring.baseline.baseline.content
    const isWritten = await hasWritten(
      wiring,
      fieldsOf(wiring, tagValues, isNewVersion(isChanged, isAuto, session.isVersioned))
    )
    saving.value = false
    if (isWritten) settle({ wiring, session, tags: tagValues.tags, isChanged, isAuto })
  }
  return { saving, save }
}

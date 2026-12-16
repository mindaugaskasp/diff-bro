import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import {
  type DocumentHead,
  type Editing,
  type SnippetDraft,
  type SnippetInlineEdit,
  useSnippetDraft,
  useSnippetInlineEdit
} from './subject'
import { freshDesk, removeMain, settle } from '../AppComposables/desk'
import { mountFor } from '../SharedUi/harness'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'

interface EditOpening {
  editing?: Editing
  isBehind?: boolean
  hasHead?: boolean
}

interface EditCase {
  draft: SnippetDraft
  edit: SnippetInlineEdit
  focused: string[]
  saved: { count: number }
  unmount: () => void
}

const dropped = vi.fn<(pressed: object) => void>()
const unmounts: (() => void)[] = []
const AUTOSAVE_MS = 5000

function headOf(focused: string[]): DocumentHead {
  return {
    focusName: (): void => {
      focused.push('name')
    },
    focusTags: (): void => {
      focused.push('tags')
    }
  }
}

function tabFor(editing: Editing, isBehind: boolean): { id: string } {
  const tabs = useTabsStore()
  const id = tabs.openSnippet(editing, '') ?? ''
  if (isBehind) tabs.newTab()
  return { id }
}

function mountEdit(opening: EditOpening = {}): EditCase {
  const editing = opening.editing ?? { id: null }
  const tab = tabFor(editing, opening.isBehind === true)
  const focused: string[] = []
  const saved = { count: 0 }
  const head = ref(opening.hasHead === false ? null : headOf(focused))
  const host = { editing, onClose: (): void => undefined, onSaved: (): void => undefined }
  const recordSave = (): void => {
    saved.count += 1
  }
  const { answer, unmount } = mountFor(() => {
    const draft = useSnippetDraft(host)
    const edit = useSnippetInlineEdit({ draft, tab, head, save: recordSave, onDropFile: dropped })
    return { draft, edit }
  })
  unmounts.push(unmount)
  return { ...answer, focused, saved, unmount }
}

async function existingEdit(): Promise<EditCase> {
  const id = await useSnippetStore().create({ name: 'Notes', content: 'body' })
  const opened = mountEdit({ editing: { id } })
  await settle()
  return opened
}

function mountFilled(opening: EditOpening = {}): EditCase {
  const opened = mountEdit(opening)
  const { name, content } = opened.draft
  name.value = 'Named'
  content.value = 'body'
  return opened
}

beforeEach(() => {
  freshDesk()
  dropped.mockReset()
})

afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount()
  vi.useRealTimers()
  removeMain()
})

describe('useSnippetInlineEdit: whether it can be saved', () => {
  it('can save a new draft with a name and content', () => {
    expect(mountFilled().edit.canSave.value).toBe(true)
  })

  it('cannot save without a name, or without content', () => {
    const { draft, edit } = mountFilled()
    draft.name.value = '  '
    expect(edit.canSave.value).toBe(false)
    draft.name.value = 'Named'
    draft.content.value = '\n'
    expect(edit.canSave.value).toBe(false)
  })

  it('cannot save while a save is under way', () => {
    const { draft, edit } = mountFilled()
    draft.saving.value = true
    expect(edit.canSave.value).toBe(false)
  })

  it('cannot save a saved snippet until it changes', async () => {
    const { draft, edit } = await existingEdit()
    expect(edit.canSave.value).toBe(false)
    draft.name.value = 'Renamed'
    expect(edit.canSave.value).toBe(true)
  })
})

describe('useSnippetInlineEdit: the name field on opening', () => {
  it('puts the caret in the name of a new, unnamed draft in front', () => {
    expect(mountEdit().focused).toEqual(['name'])
  })

  it('leaves the caret alone for a named draft, one behind, or a saved snippet', async () => {
    expect(mountEdit({ editing: { id: null, initialName: 'Named' } }).focused).toEqual([])
    expect(mountEdit({ isBehind: true }).focused).toEqual([])
    expect((await existingEdit()).focused).toEqual([])
  })

  it('opens without a head to focus', () => {
    expect(mountEdit({ hasHead: false }).edit.canSave.value).toBe(false)
  })
})

describe('useSnippetInlineEdit: the ways into editing', () => {
  it('edits the name: starts editing, then focuses it once drawn', async () => {
    const { draft, edit, focused } = await existingEdit()
    const done = edit.editName()
    expect(draft.editMode.value).toBe(true)
    expect(focused).toEqual([])
    await done
    expect(focused).toEqual(['name'])
  })

  it('edits the tags the same way', async () => {
    const { draft, edit, focused } = await existingEdit()
    await edit.editTags()
    expect(draft.editMode.value).toBe(true)
    expect(focused).toEqual(['tags'])
  })

  it('repairs a diagram as an edit', async () => {
    const { draft, edit } = await existingEdit()
    draft.chosenLanguage.value = 'mermaid'
    draft.content.value = 'flowchart TD\n  A —> B'
    edit.repair()
    expect(draft.editMode.value).toBe(true)
    expect(draft.content.value).toBe('flowchart TD\n  A --> B')
  })

  it('picks a language as an edit', async () => {
    const { draft, edit } = await existingEdit()
    edit.setLanguage('sql')
    expect(draft.editMode.value).toBe(true)
    expect(draft.chosenLanguage.value).toBe('sql')
  })

  it('hands a dropped file to the drop it was given', () => {
    const { edit } = mountEdit()
    const pressed = { type: 'drop' }
    edit.dropFile(pressed)
    expect(dropped).toHaveBeenCalledWith(pressed)
  })

  it('starts editing on a press in the content, unless it is masked', async () => {
    const { draft, edit } = await existingEdit()
    await useSnippetStore().setSnippetSecret(useSnippetStore().entries[0]?.id ?? null, true)
    edit.onContentPointerDown()
    expect(draft.editMode.value).toBe(false)
    draft.toggleReveal()
    edit.onContentPointerDown()
    expect(draft.editMode.value).toBe(true)
  })
})

describe('useSnippetInlineEdit: Escape', () => {
  it('leaves editing for a saved, unchanged snippet', async () => {
    const { draft, edit } = await existingEdit()
    draft.startEditing()
    edit.onKeydown({ key: 'Escape' })
    expect(draft.editMode.value).toBe(false)
  })

  it('stays in editing with changes, for a new draft, or on another key', async () => {
    const opened = await existingEdit()
    opened.draft.startEditing()
    opened.edit.onKeydown({ key: 'Enter' })
    opened.draft.name.value = 'Changed'
    opened.edit.onKeydown({ key: 'Escape' })
    expect(opened.draft.editMode.value).toBe(true)
    const fresh = mountEdit()
    fresh.edit.onKeydown({ key: 'Escape' })
    expect(fresh.draft.editMode.value).toBe(true)
  })

  it('lets an open find widget have the Escape', async () => {
    const { draft, edit } = await existingEdit()
    draft.startEditing()
    const widget = document.createElement('div')
    widget.className = 'find-widget'
    const field = document.createElement('input')
    widget.append(field)
    edit.onKeydown({ key: 'Escape', target: field })
    expect(draft.editMode.value).toBe(true)
  })
})

describe('useSnippetInlineEdit: ⌘S', () => {
  it('saves the tab in front when it can be saved', async () => {
    const { saved } = mountFilled()
    useUiStore().requestSnippetSave()
    await nextTick()
    expect(saved.count).toBe(1)
  })

  it('saves nothing that cannot be saved, or a tab behind', async () => {
    const empty = mountEdit()
    const behind = mountFilled({ isBehind: true })
    useUiStore().requestSnippetSave()
    await nextTick()
    expect(empty.saved.count).toBe(0)
    expect(behind.saved.count).toBe(0)
  })
})

describe('useSnippetInlineEdit: autosave', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  })

  it('saves a saved snippet’s edits as they go, without reporting a save', async () => {
    const { draft } = await existingEdit()
    draft.startEditing()
    draft.name.value = 'Renamed'
    vi.advanceTimersByTime(AUTOSAVE_MS)
    await settle()
    expect(useSnippetStore().entries[0]?.name).toBe('Renamed')
    expect(draft.isDirty.value).toBe(false)
    expect(draft.editMode.value).toBe(true)
  })

  it('never autosaves a new draft, or one out of editing', async () => {
    mountFilled()
    const { draft } = await existingEdit()
    draft.name.value = 'Renamed'
    vi.advanceTimersByTime(AUTOSAVE_MS)
    await settle()
    expect(useSnippetStore().entries).toHaveLength(1)
    expect(useSnippetStore().entries[0]?.name).toBe('Notes')
  })

  it('stops once the document goes', async () => {
    const { draft, unmount } = await existingEdit()
    draft.startEditing()
    draft.name.value = 'Renamed'
    unmount()
    unmounts.length = 0
    vi.advanceTimersByTime(AUTOSAVE_MS)
    await settle()
    expect(useSnippetStore().entries[0]?.name).toBe('Notes')
  })
})

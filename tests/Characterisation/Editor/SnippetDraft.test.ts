import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Editing, type SnippetDraft, type SnippetHost, useSnippetDraft } from './subject'
import { freshDesk, installMain, lockKey, removeMain, settle } from '../AppComposables/desk'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useImageExportStore } from '../../../src/App/RendererProcess/ImageExport/useImageExportStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'

// The snippet editor's only exits (Cancel, ×) run through requestClose. This
// covers the unsaved-changes guard that keeps a stray click from discarding
// typed or pasted code.
beforeEach(() => {
  freshDesk()
})

afterEach(() => {
  vi.useRealTimers()
  removeMain()
})

interface Host extends SnippetHost {
  ['closed']: boolean
  saved: string | null
}

// What the snippet tab hands the composable: the request, and what closing and
// saving mean in that host.
function hostFor(editing: Editing): Host {
  const host: Host = {
    editing,
    closed: false,
    saved: null,
    onClose: (): void => {
      host.closed = true
    },
    onSaved: (id): void => {
      host.saved = id
    }
  }
  return host
}

interface DraftCase {
  snippets: ReturnType<typeof useSnippetStore>
  host: Host
  draft: SnippetDraft
}

function newDraft(editing: Editing = { id: null }): DraftCase {
  const snippets = useSnippetStore()
  const host = hostFor(editing)
  return { snippets, host, draft: useSnippetDraft(host) }
}

const NO_TAGS = { tags: [], tagColors: {} }

describe('useSnippetDraft — discard guard', () => {
  it('a fresh empty draft closes immediately, no confirmation', () => {
    const { host, draft } = newDraft()
    expect(draft.isDirty.value).toBe(false)
    draft.requestClose()
    expect(draft.confirmingDiscard.value).toBe(false)
    expect(host.closed).toBe(true)
  })

  it('a draft with typed content asks to confirm instead of closing', () => {
    const { host, draft } = newDraft()
    draft.content.value = 'critical pasted code'
    expect(draft.isDirty.value).toBe(true)

    draft.requestClose()
    expect(draft.confirmingDiscard.value).toBe(true)
    expect(host.closed).toBe(false)
  })

  it('a name alone (no content yet) still counts as unsaved', () => {
    const { draft } = newDraft()
    draft.name.value = 'My snippet'
    expect(draft.isDirty.value).toBe(true)
  })

  it('Keep editing dismisses the prompt and leaves the draft open', () => {
    const { host, draft } = newDraft()
    draft.content.value = 'x'
    draft.requestClose()
    draft.keepEditing()
    expect(draft.confirmingDiscard.value).toBe(false)
    expect(host.closed).toBe(false)
  })

  it('Discard closes the editor and drops the draft', () => {
    const { host, draft } = newDraft()
    draft.content.value = 'x'
    draft.requestClose()
    draft.discardDraft()
    expect(draft.confirmingDiscard.value).toBe(false)
    expect(host.closed).toBe(true)
  })

  it('closes through the host, with no question asked', () => {
    const { host, draft } = newDraft()
    draft.content.value = 'x'
    draft.close()
    expect(host.closed).toBe(true)
  })
})

// An existing snippet, opened for viewing.
async function existingDraft(): Promise<DraftCase> {
  const snippets = useSnippetStore()
  const id = await snippets.create({
    name: 'Existing',
    content: 'body text',
    tags: ['a'],
    language: 'plaintext'
  })
  const host = hostFor({ id })
  const draft = useSnippetDraft(host)
  await settle()
  return { snippets, host, draft }
}

describe('useSnippetDraft — view/edit mode', () => {
  it('a new snippet opens straight into edit mode', () => {
    const { draft } = newDraft()
    expect(draft.editMode.value).toBe(true)
  })

  it('an existing snippet opens read-only (view mode) and Edit unlocks it', async () => {
    const { draft } = await existingDraft()
    expect(draft.editMode.value).toBe(false)
    draft.startEditing()
    expect(draft.editMode.value).toBe(true)
  })

  // #218: the sidebar files a snippet by its own tags, so the head must not show the format tag.
  it("shows an existing snippet's own tags, not its automatic format tag", () => {
    const snippets = useSnippetStore()
    snippets.$patch({
      entries: [
        {
          id: 'p',
          name: 'Test',
          tags: ['php', 'work'],
          language: 'php',
          secret: false,
          history: []
        }
      ]
    })
    vi.spyOn(snippets, 'load').mockResolvedValue('<?php echo 1;')
    const draft = useSnippetDraft(hostFor({ id: 'p' }))
    expect(draft.initialTags).toEqual(['work'])
  })

  it('opens an existing snippet on its name and language, its text once decrypted, clean', async () => {
    const { draft } = await existingDraft()
    expect(draft.name.value).toBe('Existing')
    expect(draft.chosenLanguage.value).toBe('plaintext')
    expect(draft.content.value).toBe('body text')
    expect(draft.tags.value).toEqual(['a'])
    expect(draft.isNew.value).toBe(false)
    expect(draft.isDirty.value).toBe(false)
  })

  it('opens a new snippet on the fields it was asked with, clean', () => {
    const { draft } = newDraft({
      id: null,
      initialName: 'From a file',
      initialContent: 'SELECT 1',
      initialTags: ['db'],
      initialLanguage: 'sql'
    })
    expect(draft.name.value).toBe('From a file')
    expect(draft.content.value).toBe('SELECT 1')
    expect(draft.tags.value).toEqual(['db'])
    expect(draft.initialTags).toEqual(['db'])
    expect(draft.chosenLanguage.value).toBe('sql')
    expect(draft.isNew.value).toBe(true)
    expect(draft.isDirty.value).toBe(false)
  })

  it('opens a new snippet with its language left to detection', () => {
    const { draft } = newDraft()
    expect(draft.chosenLanguage.value).toBe('auto')
  })
})

// The tab decides what saving leads to; the composable reports the id, and a
// new snippet's id is how its tab stops being a draft.
describe('useSnippetDraft — saving reports to its host', () => {
  it('reports the new id after saving a NEW snippet, and the snippet is stored', async () => {
    const { snippets, host, draft } = newDraft()
    draft.name.value = 'My note'
    draft.content.value = 'remember to hydrate'

    await draft.save(NO_TAGS)

    expect(host.saved).toBe(snippets.entries[0]?.id)
    expect(draft.isDirty.value).toBe(false)
    expect(snippets.entries).toHaveLength(1)
    expect(snippets.entries[0]?.name).toBe('My note')
  })

  it('reports the same id after saving an EDIT of an existing snippet', async () => {
    const snippets = useSnippetStore()
    const id = await snippets.create({ name: 'Original', content: 'body' })
    const host = hostFor({ id })
    const draft = useSnippetDraft(host)
    draft.editMode.value = true
    draft.name.value = 'Renamed'
    // save() guards on non-empty content; the real editor has it decrypted by now.
    draft.content.value = 'body'

    await draft.save(NO_TAGS)

    expect(host.saved).toBe(id)
    expect(snippets.entries[0]?.name).toBe('Renamed')
  })

  it('reports nothing when the vault key is unavailable, so the draft can retry', async () => {
    const { snippets, host, draft } = newDraft()
    lockKey()
    draft.name.value = 'My note'
    draft.content.value = 'body'

    await draft.save(NO_TAGS)

    expect(host.saved).toBeNull()
    expect(draft.isDirty.value).toBe(true)
    expect(snippets.entries).toHaveLength(0)
  })

  it('a NEW snippet saved once is saved again as an edit, not a second snippet', async () => {
    const { snippets, host, draft } = newDraft()
    draft.name.value = 'My note'
    draft.content.value = 'v1'
    await draft.save(NO_TAGS)
    draft.content.value = 'v2'
    await draft.save(NO_TAGS)
    expect(snippets.entries).toHaveLength(1)
    expect(draft.isNew.value).toBe(false)
    expect(host.editing.id).toBe(snippets.entries[0]?.id)
  })

  it('keeps the language picked, auto included', async () => {
    const { snippets, draft } = newDraft()
    draft.name.value = 'Auto'
    draft.content.value = 'plain words'
    await draft.save(NO_TAGS)
    expect(snippets.entries[0]?.language).toBe('auto')
  })

  it('saves nothing without a name or without content', async () => {
    const { snippets, host, draft } = newDraft()
    draft.content.value = 'body'
    await draft.save(NO_TAGS)
    draft.name.value = 'Named'
    draft.content.value = '   '
    await draft.save(NO_TAGS)
    expect(snippets.entries).toHaveLength(0)
    expect(host.saved).toBeNull()
  })

  it('saves once on a double click', async () => {
    const { snippets, draft } = newDraft()
    draft.name.value = 'Once'
    draft.content.value = 'body'
    await Promise.all([draft.save(NO_TAGS), draft.save(NO_TAGS)])
    expect(snippets.entries).toHaveLength(1)
    expect(draft.saving.value).toBe(false)
  })

  it('resolves the name’s templates once, into the field too', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 2, 10, 30))
    const { snippets, draft } = newDraft()
    draft.name.value = 'Standup {{today}} {{unknown}}'
    draft.content.value = 'notes'
    await draft.save(NO_TAGS)
    expect(draft.name.value).toBe('Standup 2026-01-02 {{unknown}}')
    expect(snippets.entries[0]?.name).toBe('Standup 2026-01-02 {{unknown}}')
  })

  it('refuses a snippet over the size limit, and says by how much', async () => {
    useSettingsStore().$patch({ maxSnippetSizeKb: 16 })
    const { snippets, host, draft } = newDraft()
    draft.name.value = 'Big'
    draft.content.value = 'x'.repeat(17 * 1024)
    await draft.save(NO_TAGS)
    expect(snippets.entries).toHaveLength(0)
    expect(host.saved).toBeNull()
    expect(useDiffStore().notice).toBe(
      'That snippet is 17 KB — over the 16 KB limit. Raise it in Settings if you really need to.'
    )
  })
})

async function autosavedDraft(): Promise<DraftCase & { entryHistory: () => unknown[] }> {
  const snippets = useSnippetStore()
  const id = await snippets.create({ name: 'Notes', content: 'v1' })
  const host = hostFor({ id })
  const draft = useSnippetDraft(host)
  await vi.waitFor(() => {
    expect(draft.content.value).toBe('v1')
  })
  draft.startEditing()
  return { snippets, host, draft, entryHistory: () => snippets.entries[0]?.history ?? [] }
}

describe('useSnippetDraft — autosave keeps one version per editing session', () => {
  it('autosaves without reporting a save, so editing carries on', async () => {
    const { host, draft } = await autosavedDraft()
    draft.content.value = 'v2'
    await draft.save(NO_TAGS, { auto: true })
    expect(host.saved).toBeNull()
    expect(draft.isDirty.value).toBe(false)
  })

  it('records the pre-edit version once, however many autosaves follow', async () => {
    const { draft, entryHistory } = await autosavedDraft()
    draft.content.value = 'v2'
    await draft.save(NO_TAGS, { auto: true })
    draft.content.value = 'v3'
    await draft.save(NO_TAGS, { auto: true })
    expect(entryHistory()).toHaveLength(1)
  })

  it('a new editing session records again', async () => {
    const { draft, entryHistory } = await autosavedDraft()
    draft.content.value = 'v2'
    await draft.save(NO_TAGS, { auto: true })
    draft.editMode.value = false
    await Promise.resolve()
    draft.startEditing()
    await Promise.resolve()
    draft.content.value = 'v3'
    await draft.save(NO_TAGS, { auto: true })
    expect(entryHistory()).toHaveLength(2)
  })

  it('a manual save still records a version, as before', async () => {
    const { draft, entryHistory } = await autosavedDraft()
    draft.content.value = 'v2'
    await draft.save(NO_TAGS, { auto: true })
    draft.content.value = 'v3'
    await draft.save(NO_TAGS)
    expect(entryHistory()).toHaveLength(2)
  })

  it('records no version for a save that changed only the name', async () => {
    const { draft, entryHistory } = await autosavedDraft()
    draft.name.value = 'Renamed notes'
    await draft.save(NO_TAGS)
    expect(entryHistory()).toHaveLength(0)
  })
})

// Secret is set from the row menu, so an open document follows the library.
describe('useSnippetDraft — secret follows the library', () => {
  it('masks the moment the entry is marked secret, and never counts as an edit', async () => {
    const snippets = useSnippetStore()
    const id = await snippets.create({ name: 'Key', content: 'body' })
    const draft = useSnippetDraft(hostFor({ id }))
    expect(draft.masked.value).toBe(false)

    await snippets.setSnippetSecret(id, true)
    expect(draft.secret.value).toBe(true)
    expect(draft.masked.value).toBe(true)
    expect(draft.isDirty.value).toBe(false)

    await snippets.setSnippetSecret(id, false)
    expect(draft.masked.value).toBe(false)
  })

  it('a new snippet is never secret', () => {
    const { draft } = newDraft()
    expect(draft.secret.value).toBe(false)
  })

  it('opens a secret masked, and shows it only while its owner asks', async () => {
    const snippets = useSnippetStore()
    const id = await snippets.create({ name: 'Key', content: 'body' })
    await snippets.setSnippetSecret(id, true)
    const draft = useSnippetDraft(hostFor({ id }))
    expect(draft.revealed.value).toBe(false)
    expect(draft.masked.value).toBe(true)
    draft.toggleReveal()
    expect(draft.masked.value).toBe(false)
    draft.toggleReveal()
    expect(draft.masked.value).toBe(true)
  })

  it('opens a new snippet shown', () => {
    expect(newDraft().draft.revealed.value).toBe(true)
  })
})

describe('useSnippetDraft — the language', () => {
  it('detects the language of the content while it is left to detection', () => {
    const { draft } = newDraft()
    draft.content.value = 'flowchart TD\n  A --> B'
    expect(draft.language.value).toBe('mermaid')
    expect(draft.isMermaid.value).toBe(true)
  })

  it('takes the language picked over what detection would say', () => {
    const { draft } = newDraft()
    draft.content.value = 'flowchart TD\n  A --> B'
    draft.chosenLanguage.value = 'markdown'
    expect(draft.language.value).toBe('markdown')
    expect(draft.isMarkdown.value).toBe(true)
    expect(draft.isMermaid.value).toBe(false)
  })

  it('is Jira only when picked', () => {
    const { draft } = newDraft()
    draft.content.value = 'h1. Title\n* item'
    expect(draft.isJira.value).toBe(false)
    draft.chosenLanguage.value = 'jira'
    expect(draft.isJira.value).toBe(true)
  })
})

const BROKEN = 'flowchart TD\n  A —> B  '

describe('useSnippetDraft — repairing a diagram', () => {
  it('offers Repair for a Mermaid draft with content', () => {
    const { draft } = newDraft()
    draft.chosenLanguage.value = 'mermaid'
    expect(draft.canRepair.value).toBe(false)
    draft.content.value = BROKEN
    expect(draft.canRepair.value).toBe(true)
  })

  it('repairs the content and says it did', () => {
    const { draft } = newDraft()
    draft.chosenLanguage.value = 'mermaid'
    draft.content.value = BROKEN
    draft.repairDiagram()
    expect(draft.content.value).toBe('flowchart TD\n  A --> B')
    expect(useDiffStore().notice).toContain('Repaired')
  })

  // The effect is often invisible, so silence on a clean diagram would read as a
  // broken button.
  it('says so when there was nothing to repair', () => {
    const { draft } = newDraft()
    draft.chosenLanguage.value = 'mermaid'
    draft.content.value = 'flowchart TD\n  A --> B'
    draft.repairDiagram()
    expect(draft.content.value).toBe('flowchart TD\n  A --> B')
    expect(useDiffStore().notice).toContain('Nothing to repair')
  })

  it('leaves a draft that is not a diagram alone, and says nothing', () => {
    const { draft } = newDraft()
    draft.chosenLanguage.value = 'plaintext'
    draft.content.value = BROKEN
    draft.repairDiagram()
    expect(draft.canRepair.value).toBe(false)
    expect(draft.content.value).toBe(BROKEN)
    expect(useDiffStore().notice).toBeFalsy()
  })
})

describe('useSnippetDraft — replacing the content', () => {
  it('takes the new text as an edit in progress', () => {
    const { draft } = newDraft()
    draft.content.value = '{"a":1}'
    draft.replaceContent('{\n  "a": 1\n}')
    expect(draft.content.value).toBe('{\n  "a": 1\n}')
    expect(draft.editMode.value).toBe(true)
  })

  it('turns a snippet open for viewing into one being edited', async () => {
    const { draft } = await existingDraft()
    draft.replaceContent('replaced')
    expect(draft.editMode.value).toBe(true)
    expect(draft.isDirty.value).toBe(true)
  })
})

async function taggedDraft(tags: string[]): Promise<{ id: string; draft: SnippetDraft }> {
  const snippets = useSnippetStore()
  const id = (await snippets.create({ name: 'Original', content: 'body', tags })) ?? ''
  const draft = useSnippetDraft(hostFor({ id }))
  await settle()
  return { id, draft }
}

const entryOf = (id: string): { name: string; tags: string[] } | undefined =>
  useSnippetStore().entries.find((entry) => entry.id === id)

describe('useSnippetDraft — tags are part of the draft', () => {
  it('a changed tag alone makes the draft dirty, and undoing it makes it clean', async () => {
    const { draft } = await taggedDraft(['alpha'])
    draft.setTags(['alpha', 'beta'])
    expect(draft.isDirty.value).toBe(true)
    draft.setTags(['alpha'])
    expect(draft.isDirty.value).toBe(false)
  })

  it('saving takes the tags as the new baseline', async () => {
    const { id, draft } = await taggedDraft(['alpha'])
    draft.setTags(['beta'])
    await draft.save({ tags: ['beta'], tagColors: {} })
    expect(draft.isDirty.value).toBe(false)
    expect(entryOf(id)?.tags).toEqual(['beta'])
  })

  it('saves nothing when the tag field refused what was typed', async () => {
    const { id, draft } = await taggedDraft(['alpha'])
    draft.name.value = 'Renamed'
    await draft.save(null)
    expect(entryOf(id)?.name).toBe('Original')
  })
})

describe('useSnippetDraft — copy', () => {
  const copied = vi.fn<(text: string) => Promise<object>>()

  function draftWith(content: string, name = 'Review'): DraftCase {
    copied.mockReset()
    copied.mockResolvedValue({ ok: true })
    installMain({ copyText: copied })
    const made = newDraft()
    made.draft.name.value = name
    made.draft.content.value = content
    return made
  }

  it('copies plain text straight away', async () => {
    const { draft } = draftWith('plain words')
    expect(await draft.copyContent()).toBe(true)
    expect(copied).toHaveBeenCalledWith('plain words')
  })

  it('asks to fill placeholders first, and does not report a copy', async () => {
    const { snippets, draft } = draftWith('Review {{file}}')
    expect(await draft.copyContent()).toBe(false)
    expect(copied).not.toHaveBeenCalled()
    expect(snippets.pendingFill).toEqual({
      name: 'Review',
      content: 'Review {{file}}',
      snippetId: null
    })
  })

  it('has nothing to copy from an empty draft', async () => {
    const { draft } = draftWith('')
    expect(await draft.copyContent()).toBe(false)
    expect(copied).not.toHaveBeenCalled()
  })

  it('asks to fill an unnamed draft with no name', async () => {
    const { snippets, draft } = draftWith('Review {{file}}', '   ')
    await draft.copyContent()
    expect(snippets.pendingFill).toEqual({
      name: undefined,
      content: 'Review {{file}}',
      snippetId: null
    })
  })
})

describe('useSnippetDraft — picture and diagram', () => {
  it('exports a saved snippet as a picture, and a new one not at all', async () => {
    const exported = vi.spyOn(useImageExportStore(), 'exportSnippet').mockResolvedValue()
    newDraft().draft.captureImage()
    expect(exported).not.toHaveBeenCalled()
    const id = await useSnippetStore().create({ name: 'Shot', content: 'body' })
    useSnippetDraft(hostFor({ id })).captureImage()
    expect(exported).toHaveBeenCalledWith(id)
  })

  it('opens the diagram viewer on the draft, named Diagram when it has no name', () => {
    const { draft } = newDraft()
    draft.content.value = 'flowchart TD\n  A --> B'
    draft.expandDiagram('dark')
    expect(useUiStore().mermaidView).toEqual({
      name: 'Diagram',
      code: 'flowchart TD\n  A --> B',
      theme: 'dark'
    })
    draft.name.value = ' Flow '
    draft.expandDiagram()
    expect(useUiStore().mermaidView).toEqual({
      name: 'Flow',
      code: 'flowchart TD\n  A --> B',
      theme: ''
    })
  })

  it('opens no viewer for an empty draft', () => {
    newDraft().draft.expandDiagram()
    expect(useUiStore().mermaidView).toBeNull()
  })
})

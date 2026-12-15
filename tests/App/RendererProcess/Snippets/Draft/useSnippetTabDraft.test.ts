import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useSnippetStore } from '../../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useSnippetTabDraft } from '../../../../../src/App/RendererProcess/Snippets/Draft/useSnippetTabDraft'
import { useTabsStore } from '../../../../../src/App/RendererProcess/Tabs/useTabsStore'
import type { DiffTab } from '../../../../../src/Modules/Tabs/Domain/Tab/DiffTab'
import type { SnippetDraft } from '../../../../../src/Modules/Tabs/Domain/Tab/SnippetDraft'
import {
  activeTab,
  freshDesk,
  removeMain,
  settle
} from '../../../../Characterisation/AppComposables/desk'
import { mountFor } from '../../../../Characterisation/SharedUi/harness'

const unmounts: (() => void)[] = []

function tabOpenedOn(editing: SnippetDraft): DiffTab {
  const tabs = useTabsStore()
  const id = tabs.openSnippet(editing, '')
  const tab = tabs.tabs.find((candidate) => candidate.id === id)
  if (!tab) throw new Error('the snippet did not open')
  return tab
}

function mountDraft(
  ...[tab, onSaved]: [DiffTab, () => void]
): ReturnType<typeof useSnippetTabDraft> {
  const { answer, unmount } = mountFor(() => useSnippetTabDraft(tab, onSaved))
  unmounts.push(unmount)
  return answer
}

beforeEach(() => {
  freshDesk()
})

afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount()
  removeMain()
})

describe('useSnippetTabDraft: what the draft opens on', () => {
  it('opens on the fields the tab was opened with', () => {
    const tab = tabOpenedOn({ id: null, initialName: 'Notes', openedPath: '/work/a.txt' })
    const { editing, draft } = mountDraft(tab, vi.fn())
    expect([editing.id, editing.openedPath, draft.name.value]).toEqual([
      null,
      '/work/a.txt',
      'Notes'
    ])
  })

  it('opens blank on a tab that carries no snippet', () => {
    const { editing, draft } = mountDraft(activeTab(), vi.fn())
    expect([editing.id, draft.name.value, draft.isNew.value]).toEqual([null, '', true])
  })
})

describe('useSnippetTabDraft: what the tab shows', () => {
  it('takes the trimmed name as its title, at once and as it changes', async () => {
    const tab = tabOpenedOn({ id: null, initialName: ' Notes ' })
    const { draft } = mountDraft(tab, vi.fn())
    expect(tab.title).toBe('Notes')
    draft.name.value = 'Renamed  '
    await nextTick()
    expect(tab.title).toBe('Renamed')
  })

  it('is marked unsaved while the draft differs from what it opened on', async () => {
    const tab = tabOpenedOn({ id: null })
    const { draft } = mountDraft(tab, vi.fn())
    expect(tab.dirty).toBe(false)
    draft.content.value = 'body'
    await nextTick()
    expect(tab.dirty).toBe(true)
  })
})

describe('useSnippetTabDraft: closing', () => {
  it('closes its tab, no longer unsaved', async () => {
    const tab = tabOpenedOn({ id: null })
    const { draft } = mountDraft(tab, vi.fn())
    draft.content.value = 'body'
    await nextTick()
    draft.close()
    expect(useTabsStore().tabs.some((open) => open.id === tab.id)).toBe(false)
    expect(tab.dirty).toBe(false)
  })
})

describe('useSnippetTabDraft: saving', () => {
  it('gives the tab the new id, stops editing, masks again and says so', async () => {
    const tab = tabOpenedOn({ id: null })
    const onSaved = vi.fn()
    const { editing, draft } = mountDraft(tab, onSaved)
    draft.name.value = 'Notes'
    draft.content.value = 'body'
    draft.revealed.value = true
    await draft.save({ tags: [], tagColors: {} })
    expect(editing.id).not.toBeNull()
    expect([tab.snippet?.id, draft.editMode.value, draft.revealed.value]).toEqual([
      editing.id,
      false,
      false
    ])
    expect(onSaved).toHaveBeenCalledOnce()
  })

  it('updates a saved snippet in place', async () => {
    const id = await useSnippetStore().create({ name: 'Notes', content: 'body' })
    const tab = tabOpenedOn({ id })
    const onSaved = vi.fn()
    const { draft } = mountDraft(tab, onSaved)
    await settle()
    draft.startEditing()
    draft.content.value = 'more'
    await draft.save({ tags: [], tagColors: {} })
    expect([tab.snippet?.id, draft.editMode.value]).toEqual([id, false])
    expect(onSaved).toHaveBeenCalledOnce()
  })
})

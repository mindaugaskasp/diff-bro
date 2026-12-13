import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useSnippetTabs } from './subject'
import { freshDesk, pairOf, removeMain } from '../AppComposables/desk'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'

const LIBRARY = [
  { id: 's1', name: 'Notes', tags: [] },
  { id: 's2', name: 'Queries', tags: [] }
]

const askToEdit = async (id: string | null, initialContent?: string): Promise<void> => {
  useSnippetStore().editingSnippet = initialContent === undefined ? { id } : { id, initialContent }
  await nextTick()
}

beforeEach(() => {
  freshDesk()
  useSnippetStore().$patch({ entries: LIBRARY.map((entry) => ({ ...entry, createdAt: 0 })) })
})

afterEach(() => {
  removeMain()
})

describe('useSnippetTabs', () => {
  it('turns a request to edit a snippet into a tab named after it', async () => {
    const snippets = useSnippetStore()
    const { activeSnippetTab } = useSnippetTabs()
    await askToEdit('s1')
    expect(snippets.editingSnippet).toBeNull()
    expect(activeSnippetTab.value?.title).toBe('Notes')
    expect(activeSnippetTab.value?.snippet?.id).toBe('s1')
  })

  it('carries a new snippet’s starting text into its tab', async () => {
    const { activeSnippetTab } = useSnippetTabs()
    await askToEdit(null, 'from the clipboard')
    expect(activeSnippetTab.value?.snippet?.initial?.initialContent).toBe('from the clipboard')
  })

  it('reports no snippet tab while a comparison is in front', () => {
    expect(useSnippetTabs().activeSnippetTab.value).toBeNull()
  })

  it('takes a request already waiting when it starts', () => {
    useSnippetStore().editingSnippet = { id: 's2' }
    const { activeSnippetTab } = useSnippetTabs()
    expect(activeSnippetTab.value?.title).toBe('Queries')
    expect(useSnippetStore().editingSnippet).toBeNull()
  })

  it('names a tab for a snippet the library does not hold with nothing', async () => {
    const { activeSnippetTab } = useSnippetTabs()
    await askToEdit('gone')
    expect(activeSnippetTab.value?.snippet?.id).toBe('gone')
    expect(activeSnippetTab.value?.title).toBe('')
  })

  it('focuses the open tab for a snippet asked for again', async () => {
    const { activeSnippetTab, snippetTabs } = useSnippetTabs()
    await askToEdit('s1')
    const first = activeSnippetTab.value?.id
    await askToEdit('s2')
    await askToEdit('s1')
    expect(activeSnippetTab.value?.id).toBe(first)
    expect(snippetTabs.value).toHaveLength(2)
  })

  it('lists every snippet tab open, and no comparison', async () => {
    const { snippetTabs } = useSnippetTabs()
    useTabsStore().open(pairOf('a.txt', 'b.txt'))
    await askToEdit('s1')
    await askToEdit('s2')
    expect(useTabsStore().tabs).toHaveLength(3)
    expect(snippetTabs.value.map((tab) => tab.title)).toEqual(['Notes', 'Queries'])
  })

  it('reports no snippet tab once a comparison is brought to the front', async () => {
    const { activeSnippetTab } = useSnippetTabs()
    await askToEdit('s1')
    useTabsStore().newTab()
    expect(activeSnippetTab.value).toBeNull()
  })
})

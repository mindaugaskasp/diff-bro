import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSnippetRowMenu } from '../../../../src/App/RendererProcess/Snippets/useSnippetRowMenu'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { listedSnippet } from './listedEntries'

beforeEach(() => {
  setActivePinia(createPinia())
  useSnippetStore().entries = [listedSnippet('s1')]
})

describe('a snippet row menu asked for what it does not offer', () => {
  it('does nothing for an unknown action', () => {
    useSnippetRowMenu(() => 's1').pick('nope')
    expect(useSnippetStore().pendingDelete).toBeNull()
  })

  it('does nothing for a row that is gone', () => {
    const menu = useSnippetRowMenu(() => 'gone')
    menu.pick('delete')
    menu.pick('color:rose')
    expect(menu.entries.value).toEqual([])
    expect(useSnippetStore().pendingDelete).toBeNull()
  })
})

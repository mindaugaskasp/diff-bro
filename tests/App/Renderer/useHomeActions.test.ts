import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useHomeActions } from '../../../src/App/Renderer/useHomeActions'
import { useSnippetStore } from '../../../src/App/Renderer/useSnippetStore'
import { useVaultStore } from '../../../src/App/Renderer/useVaultStore'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('a Home row deleted with no name', () => {
  it('asks with an empty name', () => {
    const snippetAsk = vi.spyOn(useSnippetStore(), 'requestDelete')
    const diffAsk = vi.spyOn(useVaultStore(), 'requestDelete')
    const home = useHomeActions()
    home.deleteItem({ kind: 'snippet', id: 's1' })
    home.deleteItem({ kind: 'diff', id: 'd1' })
    expect([snippetAsk.mock.calls[0], diffAsk.mock.calls[0]]).toEqual([
      ['snippet', 's1', ''],
      ['d1', '']
    ])
  })
})

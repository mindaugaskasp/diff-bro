import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useHomeActions } from '../../../../src/App/RendererProcess/Home/useHomeActions'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('a Home tool row that names no action', () => {
  it('runs nothing, so no tool counts as used', async () => {
    await useHomeActions().openItem({ kind: 'tool', id: 'tool-1' })
    expect(useSettingsStore().recentTools).toEqual([])
  })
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

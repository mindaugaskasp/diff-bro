import { describe, expect, it } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import HomeRow from '../../../../src/App/RendererProcess/Home/HomeRow.vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const HOUR = 3_600_000

const TILE = {
  kind: 'received',
  id: 'd1',
  name: 'Staging database connection string',
  hue: 'received',
  icon: 'braces',
  kindKey: 'homePanel.kind.received',
  formatKey: 'language.json',
  tags: ['infra', 'prod'],
  at: Date.now() - 2 * HOUR
} as const

const locked = {
  openText: (): Promise<{ ok: false; error: 'vault-key-unavailable' }> =>
    Promise.resolve({ ok: false, error: 'vault-key-unavailable' })
}

describe('HomeRow', () => {
  it('puts the age at the end of the name line, and the kind and tags on a line of their own', () => {
    const row = mountComponent(HomeRow, { tile: TILE }, { api: locked })
    const line = row.find('.row-2-text > .home-line')
    expect([...line.children].map((child) => child.className)).toEqual(['row-2-name', 'home-age'])
    expect(line.textContent).toBe('Staging database connection string2h')
    const meta = row.find('.row-2-text > .row-meta')
    expect(meta.querySelector('.row-kind')?.textContent).toBe('Received · JSON')
    expect([...meta.querySelectorAll('.tw-label')].map((tag) => tag.textContent)).toEqual([
      'infra',
      'prod'
    ])
    expect(row.find('.glyph-well').dataset['hue']).toBe('received')
  })

  it('draws no tags when they are switched off', async () => {
    const row = mountComponent(HomeRow, { tile: TILE }, { api: locked })
    useSettingsStore().showRowTags = false
    await row.settle()
    expect(row.findAll('.tag-word')).toEqual([])
  })

  it('opens the row menu of its kind where it was pressed', () => {
    const received = mountComponent(HomeRow, { tile: TILE }, { api: locked })
    received
      .find('.home-item')
      .dispatchEvent(new MouseEvent('contextmenu', { clientX: 40, clientY: 90, cancelable: true }))
    expect(useUiStore().rowMenu).toEqual({ kind: 'diff', id: 'd1', x: 40, y: 90 })
    received.unmount()
    const snippet = mountComponent(HomeRow, { tile: { ...TILE, kind: 'snippet', id: 's1' } })
    snippet
      .find('.home-item')
      .dispatchEvent(new MouseEvent('contextmenu', { clientX: 12, clientY: 30, cancelable: true }))
    expect(useUiStore().rowMenu).toEqual({ kind: 'snippet', id: 's1', x: 12, y: 30 })
  })

  it('opens what it names', async () => {
    const row = mountComponent(HomeRow, { tile: TILE }, { api: locked })
    row.find('.home-row').click()
    await row.settle()
    expect(useDiffStore().notice).toBe('This saved diff has expired or could not be decrypted.')
  })

  it('opens a snippet in its editor', async () => {
    const row = mountComponent(HomeRow, { tile: { ...TILE, kind: 'snippet', id: 's1' } })
    row.find('.home-row').click()
    await row.settle()
    expect(useSnippetStore(row.pinia).editingSnippet).toEqual({ id: 's1' })
  })

  it('offers to delete it', () => {
    const row = mountComponent(HomeRow, { tile: TILE }, { api: locked })
    row.find('.home-delete').click()
    expect(useVaultStore().pendingDelete).toEqual({ id: 'd1', name: TILE.name })
  })
})

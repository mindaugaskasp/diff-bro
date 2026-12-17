import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { useLanStore } from '../../../../src/App/RendererProcess/LAN/useLanStore'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import SnippetRowMenu from '../../../../src/App/RendererProcess/Snippets/SnippetRowMenu.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import type { SnippetEntry } from '../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { listedSnippet } from './listedEntries'

type Shown = Mounted<PropsOf<typeof SnippetRowMenu>>

const api = {
  openText: vi.fn(async () => Promise.resolve(ok<string | null>('body text'))),
  sealText: vi.fn(async () => Promise.resolve(err('vault-key-unavailable' as const))),
  copyText: vi.fn(async () => Promise.resolve(ok(null))),
  exportDiffFile: vi.fn(async () => Promise.resolve({ ok: true })),
  storeSave: vi.fn(async () => Promise.resolve({}))
}

function menuFor(entry: SnippetEntry, id = 's1'): Shown {
  for (const stand of Object.values(api)) stand.mockClear()
  api.openText.mockResolvedValue(ok('body text'))
  const pinia = createPinia()
  setActivePinia(pinia)
  useSnippetStore().entries = [entry]
  return mountComponent(SnippetRowMenu, { anchor: { id, x: 10, y: 20 } }, { api, pinia })
}

const words = (menu: Shown): string[] =>
  menu.findAll('.ctx-label').map((label) => label.textContent)

async function pick(menu: Shown, action: string): Promise<void> {
  menu.find(`[data-action="${action}"]`).click()
  await menu.settle()
}

describe('SnippetRowMenu', () => {
  it('lists the row’s actions in words, and closes once one is taken', async () => {
    const menu = menuFor(listedSnippet('s1', { name: 'Greeting' }))
    expect(menu.find('.rcm').getAttribute('aria-label')).toBe('Row actions')
    expect(words(menu)).toEqual(['Copy', 'Favorite', 'Export as File…', 'Secret', 'Delete…'])
    await pick(menu, 'copy')
    expect(api.copyText).toHaveBeenCalledWith('body text')
    expect(useUiStore().sidebarNotice).toBe('Copied Snippet - Greeting')
    expect(menu.emissions('close')).toEqual([[]])
  })

  it('stars the row, and asks to delete it', async () => {
    const menu = menuFor(listedSnippet('s1', { name: 'Greeting' }))
    await pick(menu, 'favorite')
    expect(useSnippetStore().entries[0]?.favorite).toBe(true)
    await pick(menu, 'delete')
    expect(useSnippetStore().pendingDelete).toEqual({ type: 'snippet', id: 's1', name: 'Greeting' })
  })

  it('shows a diagram snippet as a diagram', async () => {
    const menu = menuFor(listedSnippet('s1', { name: 'Flow', language: 'mermaid' }))
    await pick(menu, 'diagram')
    expect(useUiStore().mermaidView).toEqual({ name: 'Flow', code: 'body text', theme: '' })
  })

  it('paints the row, and clears the colour it already wears', async () => {
    const menu = menuFor(listedSnippet('s1', { color: 'teal' }))
    menu.find('[data-color="violet"]').click()
    expect(useSnippetStore().entries[0]?.color).toBe('violet')
    menu.find('[data-color="violet"]').click()
    expect(useSnippetStore().entries[0]).not.toHaveProperty('color')
    await menu.settle()
  })

  it('exports the row as a file named after it', async () => {
    const menu = menuFor(listedSnippet('s1', { name: 'Greeting', language: 'sql' }))
    await pick(menu, 'export')
    expect(api.exportDiffFile).toHaveBeenCalledWith({
      text: 'body text',
      name: 'Greeting.sql',
      format: 'text'
    })
  })

  it('says why an empty snippet cannot leave, and writes nothing', async () => {
    const menu = menuFor(listedSnippet('s1'))
    api.openText.mockResolvedValue(ok(null))
    await pick(menu, 'export')
    expect(api.exportDiffFile).not.toHaveBeenCalled()
    expect(useUiStore().sidebarNotice).not.toBe('')
  })
})

describe('SnippetRowMenu sharing', () => {
  it('hands the snippet to the share dialog while the network is on', async () => {
    const menu = menuFor(listedSnippet('s1', { name: 'Greeting', language: 'sql' }))
    expect(words(menu)).not.toContain('Share…')
    useLanStore().$patch({ isEnabled: true, isOnline: true })
    await menu.settle()
    await pick(menu, 'share')
    expect(useShareStore().snippet).toEqual({
      id: 's1',
      name: 'Greeting',
      content: 'body text',
      language: 'sql'
    })
  })

  it('never shares or exports a secret snippet, even when asked past the menu', async () => {
    const menu = menuFor(listedSnippet('s1', { secret: true }))
    useLanStore().$patch({ isEnabled: true, isOnline: true })
    await menu.settle()
    for (const action of ['share', 'export']) {
      const line = menu.find(`[data-action="${action}"]`)
      expect(line.hasAttribute('disabled')).toBe(true)
      line.removeAttribute('disabled')
      await pick(menu, action)
    }
    expect(useShareStore().snippet).toBeNull()
    expect(api.exportDiffFile).not.toHaveBeenCalled()
  })
})

describe('SnippetRowMenu marks', () => {
  it('marks a plain row secret', async () => {
    const menu = menuFor(listedSnippet('s1'))
    await pick(menu, 'secret')
    await vi.waitFor(() => {
      expect(api.openText).toHaveBeenCalled()
    })
  })

  it('is empty, and does nothing, for a row that is gone', async () => {
    const menu = menuFor(listedSnippet('s1'), 'gone')
    expect(menu.findAll('.ctx-item, .rcm-sw')).toEqual([])
    await menu.settle()
  })
})

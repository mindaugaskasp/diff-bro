import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import SnippetRow from '../../../../src/App/RendererProcess/Snippets/SnippetRow.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import type { SnippetEntry } from '../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { listedSnippet } from './listedEntries'

type Mounted = ReturnType<typeof mountComponent>

const CLAUDE_LINK = 'https://claude.ai/chat/abc'

const api = {
  openText: vi.fn(async () => Promise.resolve(ok<string | null>('body text'))),
  copyText: vi.fn(async () => Promise.resolve(ok(null))),
  openLink: vi.fn(async () => Promise.resolve({})),
  openClaudeLink: vi.fn(async () => Promise.resolve({})),
  storeReveal: vi.fn(async () => Promise.resolve({}))
}

function rowFor(entry: SnippetEntry, props: Readonly<Record<string, unknown>> = {}): Mounted {
  for (const stand of Object.values(api)) stand.mockClear()
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useSnippetStore()
  store.entries = [entry]
  return mountComponent(SnippetRow, { entry, ...props }, { api, pinia })
}

const words = (mounted: Mounted): string[] =>
  [...mounted.root.querySelectorAll('.tw-label')].map((label) => label.textContent)

const button = (mounted: Mounted, label: string): HTMLElement =>
  mounted.find(`button[aria-label="${label}"]`)

describe('SnippetRow drawing', () => {
  it('leaves out the tags its tag section already names', () => {
    const entry = listedSnippet('s1', { tags: ['backend', 'db', 'go'] })
    expect(words(rowFor(entry))).toEqual(['backend', 'db', 'go'])
    expect(words(rowFor(entry, { section: 'backend/db' }))).toEqual(['go'])
  })

  it('shows the name, its kind and a plain star', () => {
    const mounted = rowFor(listedSnippet('s1', { name: 'Greeting' }))
    expect(mounted.find('.nm').textContent).toBe('Greeting')
    expect(mounted.find('.row-well').dataset['tip']).toBe('Language: plaintext')
    expect(button(mounted, 'Favorite (pin to top)').dataset['tip']).toBe('Favorite')
    expect(mounted.find('li.row').getAttribute('draggable')).toBe('true')
    expect(mounted.find('li.row').getAttribute('style')).toBeNull()
    expect(mounted.findAll('.secret-mark, .new-badge')).toEqual([])
  })

  it('marks a favourite, a secret and a colour', () => {
    const entry = listedSnippet('s1', { secret: true, color: 'rose', vars: ['who'] })
    const mounted = rowFor(entry, { isFavorite: true })
    const row = mounted.find('li.row')
    expect(row.classList.contains('favorite')).toBe(true)
    expect(row.getAttribute('draggable')).toBe('false')
    expect(row.dataset['color']).toBe('rose')
    expect(row.style.getPropertyValue('--snip-color')).toBe('#e9687e')
    expect(mounted.root.querySelectorAll('svg.secret-mark, .nm-line svg')).toHaveLength(1)
    expect(button(mounted, 'Unfavorite').classList.contains('on')).toBe(true)
  })

  it('marks the row just made until it is pressed, and the row just moved', async () => {
    const mounted = rowFor(listedSnippet('s1'))
    const shell = useUiStore()
    shell.lastCreatedRowId = 's1'
    shell.lastMovedRowId = 's1'
    await mounted.settle()
    const row = mounted.find('li.row')
    expect(row.dataset['newRow']).toBe('s1')
    expect(row.classList.contains('is-moved')).toBe(true)
    expect(mounted.find('.new-badge').textContent).toBe('New')
    mounted.find('button.entry').dispatchEvent(new Event('pointerdown'))
    await mounted.settle()
    expect(shell.lastCreatedRowId).toBeNull()
    expect(mounted.findAll('.new-badge')).toEqual([])
  })
})

describe('SnippetRow acting', () => {
  it('opens the snippet, stars it, and asks to delete it', async () => {
    const mounted = rowFor(listedSnippet('s1', { name: 'Greeting' }))
    const store = useSnippetStore()
    mounted.find('button.entry').click()
    expect(store.editingSnippet).toEqual({ id: 's1' })
    button(mounted, 'Favorite (pin to top)').click()
    expect(store.entries[0]?.favorite).toBe(true)
    button(mounted, 'Delete').click()
    expect(store.pendingDelete).toEqual({ type: 'snippet', id: 's1', name: 'Greeting' })
    await mounted.settle()
  })

  it('opens the colour menu where the row was pressed', () => {
    const mounted = rowFor(listedSnippet('s1'))
    mounted
      .find('li.row')
      .dispatchEvent(new MouseEvent('contextmenu', { clientX: 12, clientY: 34, cancelable: true }))
    expect(useUiStore().rowColorMenu).toEqual({ id: 's1', x: 12, y: 34 })
  })

  it('leaves Alt+Up alone outside a list that reorders', () => {
    const mounted = rowFor(listedSnippet('s1'))
    const pressed = new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, cancelable: true })
    mounted.find('li.row').dispatchEvent(pressed)
    expect(pressed.defaultPrevented).toBe(false)
  })

  it('opens the colour menu under the row from the keyboard, which gives no pointer', () => {
    const mounted = rowFor(listedSnippet('s1'))
    const row = mounted.find('li.row')
    row.getBoundingClientRect = (): DOMRect =>
      DOMRect.fromRect({ x: 40, y: 100, width: 200, height: 20 })
    row.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    expect(useUiStore().rowColorMenu).toEqual({ id: 's1', x: 40, y: 120 })
  })

  it('copies the snippet and says so', async () => {
    const mounted = rowFor(listedSnippet('s1', { name: 'Greeting' }))
    button(mounted, 'Copy to clipboard').click()
    await mounted.settle()
    expect(api.copyText).toHaveBeenCalledWith('body text')
    expect(useUiStore().sidebarNotice).toBe('Copied Snippet - Greeting')
  })

  it('reveals the snippet file', () => {
    const mounted = rowFor(listedSnippet('s1'))
    button(mounted, 'Show in folder').click()
    expect(api.storeReveal).toHaveBeenCalledWith('snippets')
  })
})

describe('SnippetRow kinds', () => {
  it('shows a diagram snippet as a diagram', async () => {
    const mounted = rowFor(listedSnippet('s1', { name: 'Flow', language: 'mermaid' }))
    expect(mounted.findAll('button[aria-label="Open link in browser"]')).toEqual([])
    button(mounted, 'View diagram').click()
    await mounted.settle()
    expect(useUiStore().mermaidView).toEqual({ name: 'Flow', code: 'body text', theme: '' })
  })

  it('opens a link snippet in the browser', async () => {
    api.openText.mockResolvedValue(ok('https://example.com/page'))
    const mounted = rowFor(listedSnippet('s1', { language: 'url' }))
    button(mounted, 'Open link in browser').click()
    await mounted.settle()
    expect(api.openLink).toHaveBeenCalledWith('https://example.com/page')
  })

  it('opens the Claude link a Claude snippet holds', async () => {
    api.openText.mockResolvedValue(ok(`See ${CLAUDE_LINK}`))
    const mounted = rowFor(listedSnippet('s1', { language: 'claude' }))
    expect(mounted.findAll('button[aria-label="View diagram"]')).toEqual([])
    button(mounted, 'Open Claude link').click()
    await mounted.settle()
    expect(api.openClaudeLink).toHaveBeenCalledWith(CLAUDE_LINK)
  })
})

describe('SnippetRow without an id', () => {
  it('opens as a new draft and asks to delete under no id', () => {
    const bare: SnippetEntry = { name: 'Loose', secret: false, tags: [], history: [] }
    const mounted = rowFor(bare)
    const store = useSnippetStore()
    mounted.find('button.entry').dispatchEvent(new Event('pointerdown'))
    mounted.find('button.entry').click()
    expect(store.editingSnippet).toEqual({ id: null })
    button(mounted, 'Favorite (pin to top)').click()
    expect(store.entries[0]?.favorite).toBeUndefined()
    button(mounted, 'Delete').click()
    expect(store.pendingDelete).toEqual({ type: 'snippet', id: '', name: 'Loose' })
    mounted.find('li.row').dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    expect(useUiStore().rowColorMenu).toEqual({ id: '', x: 0, y: 0 })
  })
})

describe('SnippetRow dragging', () => {
  it('carries the id on a drag', () => {
    const mounted = rowFor(listedSnippet('s1'))
    const carried = vi.fn()
    const dragged = new Event('dragstart', { cancelable: true })
    Object.defineProperty(dragged, 'dataTransfer', { value: { setData: carried, dropEffect: '' } })
    mounted.find('li.row').dispatchEvent(dragged)
    expect(carried).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('s1'))
  })
})

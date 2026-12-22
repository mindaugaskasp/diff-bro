import { describe, expect, it } from 'vitest'
import { type VNode, defineComponent, h, nextTick, onMounted, ref } from 'vue'
import SidebarSearch from '../../../../../src/Modules/Snippets/Renderer/Filter/SidebarSearch.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'

type Shown = Mounted<PropsOf<typeof SidebarSearch>>

interface Start {
  readonly modelValue?: string
  readonly scope?: string
  readonly tags?: readonly string[]
  readonly counts?: ReadonlyMap<string, number>
  readonly colorOf?: (path: string) => string | null
}

const TAGS = ['work/api', 'home']
const colorOf = (path: string): string | null => (path === 'home' ? '#299ff4' : null)
const ON_QUERY = 'onUpdate:modelValue'
const ON_SCOPE = 'onUpdate:scope'

// The parent keeps the query and the scope, as the sidebar does.
function showSearch(start: Start = {}): Shown {
  const held: { mounted?: Shown } = {}
  const props = {
    placeholder: 'Search snippets',
    ...start,
    [ON_QUERY]: (typed: string): void => void held.mounted?.setProps({ modelValue: typed }),
    [ON_SCOPE]: (path: string): void => void held.mounted?.setProps({ scope: path })
  }
  const mounted = mountComponent(SidebarSearch, props)
  held.mounted = mounted
  return mounted
}

const box = (shown: Shown): HTMLInputElement => shown.find('input[type="search"]', HTMLInputElement)
const scopeRows = (shown: Shown): string[] =>
  shown.findAll('.scope-list [role="option"] .tw-label').map((row) => row.textContent.trim())
const selectedRow = (shown: Shown): string | undefined =>
  shown.findAll('[aria-selected="true"] .tw-label').map((row) => row.textContent.trim())[0]

async function press(shown: Shown, key: string): Promise<void> {
  box(shown).dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
  await nextTick()
}

async function type(shown: Shown, text: string): Promise<void> {
  box(shown).value = text
  box(shown).dispatchEvent(new Event('input'))
  await nextTick()
}

describe('SidebarSearch', () => {
  it('is a combobox with its placeholder, offering a tag scope when the list has tags', () => {
    const shown = showSearch({ tags: TAGS })
    expect(box(shown).placeholder).toBe('Search snippets')
    expect(box(shown).getAttribute('aria-label')).toBe('Search snippets')
    expect(box(shown).getAttribute('aria-expanded')).toBe('false')
    expect(shown.find('.hash-btn').getAttribute('aria-label')).toBe('Search inside a tag')
    expect(shown.find('.hash-btn').dataset['tip']).toBe('Search inside a tag (#)')
  })

  it('offers no tag scope when the list has no tags', () => {
    expect(showSearch().root.querySelector('.hash-btn')).toBeNull()
  })

  it('hands back what is typed, and clears it from its clear button', async () => {
    const shown = showSearch({ tags: TAGS })
    await type(shown, 'deploy')
    expect(shown.emissions('update:modelValue')).toEqual([['deploy']])
    expect(shown.root.querySelector('.hash-btn')).toBeNull()
    const clear = shown.find('button[aria-label="Clear search"]')
    expect(clear.dataset['tip']).toBe('Clear the search box')
    clear.click()
    await nextTick()
    expect(box(shown).value).toBe('')
    expect(shown.emissions('update:modelValue')).toEqual([['deploy'], ['']])
  })

  it('starts a # from its scope button, focused, listing every tag and its parents', async () => {
    const shown = showSearch({ tags: TAGS })
    shown.find('.hash-btn').click()
    await nextTick()
    expect(box(shown).value).toBe('#')
    expect(document.activeElement).toBe(box(shown))
    expect(scopeRows(shown)).toEqual(['home', 'work', 'work/api'])
    expect(box(shown).getAttribute('aria-expanded')).toBe('true')
  })

  it('lists no scope for a focused box or a plain word that names a tag', async () => {
    const shown = showSearch({ tags: TAGS })
    box(shown).dispatchEvent(new FocusEvent('focus'))
    box(shown).click()
    await nextTick()
    expect(shown.findAll('.scope-list')).toEqual([])
    await type(shown, 'home')
    expect(shown.findAll('.scope-list')).toEqual([])
    expect(box(shown).getAttribute('aria-expanded')).toBe('false')
  })

  it('closes the scopes once the text no longer starts with #', async () => {
    const shown = showSearch({ tags: TAGS })
    await type(shown, '#home')
    expect(scopeRows(shown)).toEqual(['home'])
    await type(shown, 'home')
    expect(shown.findAll('.scope-list')).toEqual([])
    await type(shown, '#')
    expect(scopeRows(shown)).toHaveLength(3)
    shown.find('button[aria-label="Clear search"]').click()
    await nextTick()
    expect(shown.findAll('.scope-list')).toEqual([])
  })

  it('moves through the scopes with the arrows and picks one with Enter', async () => {
    const shown = showSearch({ tags: TAGS })
    await type(shown, '#w')
    expect(scopeRows(shown)).toEqual(['work', 'work/api'])
    expect(selectedRow(shown)).toBe('work')
    await press(shown, 'ArrowDown')
    expect(selectedRow(shown)).toBe('work/api')
    expect(shown.find('.scope-list .on .tw-label').textContent).toBe('work/api')
    await press(shown, 'Enter')
    expect(shown.emissions('update:scope')).toEqual([['work/api']])
    expect(box(shown).value).toBe('')
    expect(scopeRows(shown)).toEqual([])
  })

  it('draws each scope as its dot and word, with how many items sit under it', async () => {
    const counts = new Map([
      ['home', 12],
      ['work', 3],
      ['work/api', 1]
    ])
    const shown = showSearch({ tags: TAGS, counts, colorOf })
    await type(shown, '#')
    const rows = shown.findAll('.scope-list [role="option"]')
    expect(rows.map((row) => row.querySelector('.scope-count')?.textContent)).toEqual([
      '12',
      '3',
      '1'
    ])
    expect(rows.map((row) => row.querySelectorAll('.tag-word .tw-dot').length)).toEqual([1, 1, 1])
    const inks = shown
      .findAll('.scope-list .tag-word')
      .map((word) => word.style.getPropertyValue('--tc'))
    expect(inks).toEqual(['#299ff4', '', ''])
  })

  it('draws a scope without a count or a colour when it is told neither', async () => {
    const shown = showSearch({ tags: TAGS })
    await type(shown, '#home')
    expect(shown.find('.scope-count').textContent).toBe('')
    expect(shown.find('.scope-list .tag-word').getAttribute('style')).toBeNull()
  })

  it('picks a scope pressed with the pointer', async () => {
    const shown = showSearch({ tags: TAGS })
    await type(shown, '#')
    shown
      .findAll('.scope-list li')[0]
      ?.dispatchEvent(new MouseEvent('mousedown', { cancelable: true }))
    await nextTick()
    expect(shown.emissions('update:scope')).toEqual([['home']])
  })

  it('shows a picked scope as a chip that its button or Backspace takes off', async () => {
    const shown = showSearch({ tags: TAGS, scope: 'work' })
    expect(shown.find('.scope-chip .scope-text').textContent).toBe('work')
    expect(shown.root.querySelector('.hash-btn')).toBeNull()
    shown.find('button[aria-label="Clear the work scope"]').click()
    await nextTick()
    expect(shown.root.querySelector('.scope-chip')).toBeNull()
    await shown.setProps({ scope: 'home' })
    await press(shown, 'Backspace')
    expect(shown.emissions('update:scope')).toEqual([[''], ['']])
  })

  it('takes focus when its parent asks', () => {
    const parent = defineComponent({
      setup(): () => VNode {
        const search = ref<{ focus: () => void } | null>(null)
        onMounted(() => {
          search.value?.focus()
        })
        return (): VNode => h(SidebarSearch, { ref: search, placeholder: 'Find' })
      }
    })
    const shown = mountComponent(parent, {})
    expect(document.activeElement).toBe(shown.find('input[type="search"]'))
  })
})

import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import LauncherSearch from '../../../../../src/Modules/QuickLook/Renderer/Components/LauncherSearch.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

interface Focusable {
  readonly focus: () => void
  readonly reclaim: () => void
}

const isFocusable = (candidate: unknown): candidate is Focusable =>
  typeof candidate === 'object' &&
  candidate !== null &&
  typeof Reflect.get(candidate, 'focus') === 'function' &&
  typeof Reflect.get(candidate, 'reclaim') === 'function'

const exposed = ref<unknown>(null)

const searchHost = {
  setup: (): (() => ReturnType<typeof h>) => () =>
    h(LauncherSearch, {
      newKey: '⌘N',
      query: 'draft',
      ref: (instance: unknown) => {
        exposed.value = instance
      }
    })
}

const exposedSearch = (): Focusable => {
  if (!isFocusable(exposed.value)) throw new Error('the search exposed no focus')
  return exposed.value
}

describe('LauncherSearch', () => {
  it('shows the query, and reports each edit back as the new query', async () => {
    const search = mountComponent(LauncherSearch, { newKey: '⌘N', query: 'json' })
    const input = search.find('input.ql-input', HTMLInputElement)
    expect(input.value).toBe('json')
    expect(input.placeholder).toBe('Search snippets & tools…')
    input.value = 'jwt'
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(search.emissions('update:query')).toEqual([['jwt']])
  })

  it('passes keys on to the launcher', () => {
    const search = mountComponent(LauncherSearch, { newKey: '⌘N', query: '' })
    const pressed = new KeyboardEvent('keydown', { key: 'ArrowDown' })
    search.find('input.ql-input').dispatchEvent(pressed)
    expect(search.emissions('keydown')).toEqual([[pressed]])
  })

  it('asks for a new snippet from the plus button, whose tip names the key', () => {
    const search = mountComponent(LauncherSearch, { newKey: 'Ctrl+N', query: '' })
    const add = search.find('button.ql-add')
    expect(add.dataset['tip']).toBe('Capture a new snippet (Ctrl+N)')
    expect(add.getAttribute('aria-label')).toBe('New snippet')
    add.click()
    expect(search.emissions('add')).toEqual([[]])
  })

  it('has no shelf chevron unless the card is compact', () => {
    const search = mountComponent(LauncherSearch, { newKey: '⌘N', query: '' })
    expect(search.findAll('button.ql-shelf')).toEqual([])
    expect(search.find('.ql-search').classList.contains('bare')).toBe(false)
  })

  it('offers to show a hidden shelf from a bare band', () => {
    const search = mountComponent(LauncherSearch, { newKey: '⌘N', query: '', shelf: 'hidden' })
    const chevron = search.find('button.ql-shelf')
    expect(search.find('.ql-search').classList.contains('bare')).toBe(true)
    expect(chevron.dataset['tip']).toBe('Show library')
    expect(chevron.getAttribute('aria-label')).toBe('Show library')
    expect(chevron.getAttribute('aria-expanded')).toBe('false')
    chevron.click()
    expect(search.emissions('shelf')).toEqual([[]])
  })

  it('offers to hide a shown shelf', () => {
    const search = mountComponent(LauncherSearch, { newKey: '⌘N', query: '', shelf: 'shown' })
    const chevron = search.find('button.ql-shelf')
    expect(search.find('.ql-search').classList.contains('bare')).toBe(false)
    expect(chevron.dataset['tip']).toBe('Hide library')
    expect(chevron.getAttribute('aria-label')).toBe('Hide library')
    expect(chevron.getAttribute('aria-expanded')).toBe('true')
  })

  it('is a combobox over the results, naming the row the keys are on', () => {
    const search = mountComponent(LauncherSearch, { newKey: '⌘N', query: '', activeRow: 2 })
    const input = search.find('input.ql-input')
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-label')).toBe('Search snippets & tools…')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe('ql-results')
    expect(input.getAttribute('aria-activedescendant')).toBe('ql-results-option-2')
  })

  it('names no row while no results are drawn', () => {
    const search = mountComponent(LauncherSearch, { newKey: '⌘N', query: '' })
    const input = search.find('input.ql-input')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
  })

  it('focuses and selects the query, or only takes focus back', () => {
    const search = mountComponent(searchHost, {})
    const input = search.find('input.ql-input', HTMLInputElement)
    exposedSearch().focus()
    expect(document.activeElement).toBe(input)
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 5])
    input.setSelectionRange(5, 5)
    input.blur()
    exposedSearch().reclaim()
    expect(document.activeElement).toBe(input)
    expect(input.selectionStart).toBe(5)
  })
})

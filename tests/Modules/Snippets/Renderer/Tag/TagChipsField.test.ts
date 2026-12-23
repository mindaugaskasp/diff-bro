import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import TagChipsField from '../../../../../src/Modules/Snippets/Renderer/Tag/TagChipsField.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { openTagWorld } from './tagWorld'

type Props = PropsOf<typeof TagChipsField>

const ROSE = '#e9687e'
const KNOWN = {
  work: { color: ROSE, rank: 3 },
  home: { color: '#c18f00', rank: 2 },
  draft: { color: '#18b46d', rank: 1 }
}
const TWENTY = Array.from({ length: 20 }, (_unused, index) => `tag${index.toString()}`)

const IN_USE = [{ id: 'in-use', name: 'Tagged', tags: ['work', 'home', 'draft'] }]

function mountField(changes: Partial<Props> = {}): Mounted<Props> {
  const { store, pinia } = openTagWorld({ tags: KNOWN, entries: IN_USE })
  return mountComponent(TagChipsField, { store, ...changes }, { pinia })
}

const chips = (field: Mounted<Props>): string[] =>
  field.findAll('.tagfield .tag-chip').map((chip) => chip.textContent.trim())
const suggestionNames = (field: Mounted<Props>): string[] =>
  field.findAll('.suggest .sugg').map((chip) => chip.textContent.trim())
const input = (field: Mounted<Props>): HTMLInputElement =>
  field.find('input.taginput', HTMLInputElement)

async function type(field: Mounted<Props>, typed: string, key = 'Enter'): Promise<void> {
  input(field).value = typed
  input(field).dispatchEvent(new Event('input'))
  await nextTick()
  input(field).dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
  await nextTick()
}

describe('TagChipsField', () => {
  it('is labelled Tags and nothing more, counting only once the cap is in sight', () => {
    const field = mountField({ initial: ['work'] })
    expect(field.find('.field-label').textContent.trim()).toBe('Tags')
    const box = field.find('input.taginput', HTMLInputElement)
    expect([box.placeholder, box.getAttribute('aria-label')]).toEqual(['add a tag…', 'Add tag'])
    expect(field.findAll('.cap')).toEqual([])
    const near = mountField({ initial: TWENTY.slice(0, 15) })
    expect(near.find('.cap').textContent.trim()).toBe('15 of 20')
    expect(near.find('.cap').classList).not.toContain('full')
  })

  it('draws a suggestion as the dot and word a row uses', () => {
    const word = mountField({ initial: ['home'] }).find('.sugg > .tag-word')
    expect(word.querySelector('.tw-dot')).not.toBeNull()
    expect(word.querySelector('.tw-label')?.textContent).toBe('work')
  })

  it('draws each tag as a chip in its colour, and removes one from its button', async () => {
    const field = mountField({ initial: ['work', 'fresh'] })
    expect(chips(field)).toEqual(['work', 'fresh'])
    expect(field.find('.tag-chip').style.getPropertyValue('--tc')).toBe(ROSE)
    field.find('[aria-label="Remove tag work"]').click()
    await nextTick()
    expect(chips(field)).toEqual(['fresh'])
  })

  it('adds what is typed on Enter, holding a colour for a tag the library lacks', async () => {
    const field = mountField()
    await type(field, 'Fresh')
    expect(chips(field)).toEqual(['fresh'])
    expect(input(field).value).toBe('')
    expect(field.find('.tag-chip').style.getPropertyValue('--tc')).toMatch(/^#/)
  })

  it('suggests the tags in use, and adds one on a click that keeps the focus', async () => {
    const field = mountField({ initial: ['home'] })
    expect(suggestionNames(field)).toEqual(['work', 'draft'])
    expect(field.find('.sugg').style.getPropertyValue('--tc')).toBe(ROSE)
    const press = new MouseEvent('mousedown', { cancelable: true })
    field.find('.sugg').dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
    field.find('.sugg').click()
    await nextTick()
    expect(chips(field)).toEqual(['home', 'work'])
  })

  it('focuses the box on a click anywhere in the field', () => {
    const field = mountField()
    field.find('.tagfield').click()
    expect(document.activeElement).toBe(input(field))
  })

  it('keeps what was typed when the box is left', async () => {
    const field = mountField()
    input(field).value = 'kept'
    input(field).dispatchEvent(new Event('input'))
    input(field).dispatchEvent(new Event('blur'))
    await nextTick()
    expect(chips(field)).toEqual(['kept'])
  })

  it('says how deep a tag can go when one nests too far', async () => {
    const field = mountField()
    await type(field, 'a/b/c/d')
    expect(field.find('[role="alert"]').textContent.trim()).toBe(
      'Tags nest up to 3 levels. "a/b/c" is the deepest this can go.'
    )
    expect(chips(field)).toEqual([])
  })

  it('stops taking tags at the cap, and says to remove one first', () => {
    const field = mountField({ initial: TWENTY })
    expect(input(field).disabled).toBe(true)
    expect(input(field).placeholder).toBe('')
    expect(field.find('.cap').textContent.trim()).toBe('20 of 20 — remove one to add another')
    expect(field.find('.cap').classList).toContain('full')
    expect(suggestionNames(field)).toEqual([])
  })

  it('shows the tags without any way to change them while read-only', () => {
    const field = mountField({ initial: ['work'], isReadOnly: true })
    expect(chips(field)).toEqual(['work'])
    expect(field.find('.tagfield').classList).toContain('ro')
    expect(field.findAll('.x, input, .cap, .suggest, .tag-empty')).toEqual([])
    field.find('.tagfield').click()
    expect(document.activeElement).toBe(document.body)
  })

  it('says Default for a read-only field with no tags', () => {
    const field = mountField({ isReadOnly: true })
    expect(field.find('.tag-empty').textContent).toBe('Default')
  })

  it('stops focusing the box once it turns read-only', async () => {
    const field = mountField()
    await field.setProps({ isReadOnly: true })
    field.find('.tagfield').click()
    expect(document.activeElement).toBe(document.body)
  })
})

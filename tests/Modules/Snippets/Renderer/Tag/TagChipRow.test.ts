import { describe, expect, it } from 'vitest'
import { type VNode, defineComponent, h, nextTick, useTemplateRef } from 'vue'
import TagChipRow from '../../../../../src/Modules/Snippets/Renderer/Tag/TagChipRow.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { openTagWorld } from './tagWorld'

type Props = PropsOf<typeof TagChipRow>

const ROSE = '#e9687e'
const KNOWN = {
  work: { color: ROSE, rank: 3 },
  home: { color: '#c18f00', rank: 2 },
  draft: { color: '#18b46d', rank: 1 }
}
const IN_USE = [{ id: 'in-use', name: 'Tagged', tags: ['work', 'home', 'draft'] }]
const FIVE = ['work', 'home', 'draft', 'old', 'misc']
const TWENTY = Array.from({ length: 20 }, (_unused, index) => `tag${index.toString()}`)

function mountRow(changes: Partial<Props> = {}): Mounted<Props> {
  const { store, pinia } = openTagWorld({ tags: KNOWN, entries: IN_USE })
  return mountComponent(TagChipRow, { store, ...changes }, { pinia })
}

const shown = (row: Mounted<Props>): string[] =>
  row.findAll('.tag-row > .tag-word').map((word) => word.textContent.trim())
const input = (row: Mounted<Props>): HTMLInputElement =>
  row.find('input.taginput', HTMLInputElement)

async function focusBox(row: Mounted<Props>): Promise<void> {
  input(row).dispatchEvent(new Event('focus'))
  await nextTick()
}

async function type(row: Mounted<Props>, typed: string): Promise<void> {
  input(row).value = typed
  input(row).dispatchEvent(new Event('input'))
  await nextTick()
}

async function press(row: Mounted<Props>, key: string): Promise<void> {
  input(row).dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
  await nextTick()
}

describe('TagChipRow', () => {
  it('shows three tags in their colours, each removable, then a plain +N', () => {
    const row = mountRow({ initial: FIVE })
    expect(shown(row)).toEqual(['work', 'home', 'draft'])
    expect(row.find('.tag-row > .tag-word').style.getPropertyValue('--tc')).toBe(ROSE)
    expect(row.find('.tw-label').dataset['tip']).toBe('work')
    expect(row.find('.more-chip').textContent.trim()).toBe('+2')
    expect(row.find('.tag-row > .tag-word .x').dataset['tip']).toBe('Remove work')
  })

  it('shows no +N while every tag fits', () => {
    const row = mountRow({ initial: ['work'] })
    expect(row.findAll('.more-chip')).toEqual([])
  })

  it('removes a tag from its button, and says what the tags became', async () => {
    const row = mountRow({ initial: FIVE })
    row.find('[aria-label="Remove tag home"]').click()
    await nextTick()
    expect(shown(row)).toEqual(['work', 'draft', 'old'])
    expect(row.emissions('change')).toEqual([[['work', 'draft', 'old', 'misc']]])
  })

  it('removes a tag out of sight from the +N popover', async () => {
    const row = mountRow({ initial: FIVE })
    row.find('.more-chip').click()
    await nextTick()
    row.find('.tag-more-pop [aria-label="Remove tag misc"]').click()
    await nextTick()
    expect(row.find('.more-chip').textContent.trim()).toBe('+1')
  })

  it('says what the tags would be with what is typed, as it is typed', async () => {
    const row = mountRow({ initial: ['work'] })
    await type(row, 'Fresh')
    expect(row.emissions('change')).toEqual([[['work', 'fresh']]])
  })

  it('opens the count and the suggestions while the box has the focus', async () => {
    const row = mountRow({ initial: ['home'] })
    expect(row.findAll('.tag-pop')).toEqual([])
    await focusBox(row)
    expect(row.find('.input-pill').classList).toContain('focused')
    expect(row.find('.tag-pop .cap').textContent.trim()).toBe('1 of 20')
    const suggestions = row.findAll('.tag-pop .sugg')
    expect(suggestions.map((chip) => chip.textContent.trim())).toEqual(['work', 'draft'])
    expect(suggestions[0]?.style.getPropertyValue('--tc')).toBe(ROSE)
  })

  it('adds a suggestion on a click that keeps the focus in the box', async () => {
    const row = mountRow()
    await focusBox(row)
    const mousedown = new MouseEvent('mousedown', { cancelable: true })
    row.find('.sugg').dispatchEvent(mousedown)
    expect(mousedown.defaultPrevented).toBe(true)
    row.find('.sugg').click()
    await nextTick()
    expect(shown(row)).toEqual(['work'])
  })

  it('adds what is typed on Enter, and keeps it when the box is left', async () => {
    const row = mountRow()
    await focusBox(row)
    await type(row, 'first')
    await press(row, 'Enter')
    await type(row, 'second')
    input(row).dispatchEvent(new Event('blur'))
    await nextTick()
    expect(shown(row)).toEqual(['first', 'second'])
    expect(row.findAll('.tag-pop')).toEqual([])
  })

  it('says how deep a tag can go when one nests too far', async () => {
    const row = mountRow()
    await focusBox(row)
    await type(row, 'a/b/c/d')
    await press(row, 'Enter')
    expect(row.find('.tag-pop [role="alert"]').textContent.trim()).toBe(
      'Tags nest up to 3 levels. "a/b/c" is the deepest this can go.'
    )
  })

  it('stops taking tags at the cap, and says to remove one first', async () => {
    const row = mountRow({ initial: TWENTY })
    await focusBox(row)
    expect(input(row).readOnly).toBe(true)
    expect(input(row).placeholder).toBe('')
    expect(row.find('.tag-pop .cap').textContent.trim()).toBe(
      '20 of 20 — remove one to add another'
    )
    expect(row.find('.tag-pop .cap').classList).toContain('full')
    expect(row.findAll('.suggest')).toEqual([])
  })

  it('offers an empty box with a placeholder below the cap', () => {
    const row = mountRow()
    expect(input(row).readOnly).toBe(false)
    expect(input(row).placeholder).toBe('add a tag…')
  })

  it('asks to edit, with no box and no remove buttons, while read-only', () => {
    const row = mountRow({ initial: ['work'], isReadOnly: true })
    expect(row.findAll('input, .x')).toEqual([])
    row.find('button.add-pill').click()
    expect(row.find('button.add-pill').textContent.trim()).toBe('Add tag')
    expect(row.emissions('requestEdit')).toEqual([[]])
  })
})

describe('TagChipRow, from its parent', () => {
  const parent = defineComponent({
    props: { isReadOnly: { type: Boolean, required: true } },
    setup(props) {
      const { store } = openTagWorld()
      const chipRow = useTemplateRef<{ focus: () => void }>('chipRow')
      return (): VNode[] => [
        h(TagChipRow, { ref: 'chipRow', store, isReadOnly: props.isReadOnly }),
        h('button', { class: 'focus-tags', onClick: () => chipRow.value?.focus() })
      ]
    }
  })

  it('takes the focus into the box', () => {
    const mounted = mountComponent(parent, { isReadOnly: false })
    mounted.find('.focus-tags').click()
    expect(document.activeElement).toBe(mounted.find('input.taginput'))
  })

  it('has no box to focus once it turns read-only', async () => {
    const mounted = mountComponent(parent, { isReadOnly: false })
    await mounted.setProps({ isReadOnly: true })
    mounted.find('.focus-tags').click()
    expect(document.activeElement).toBe(document.body)
  })
})

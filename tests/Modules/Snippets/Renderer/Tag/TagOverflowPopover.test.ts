import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import TagOverflowPopover from '../../../../../src/Modules/Snippets/Renderer/Tag/TagOverflowPopover.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'

type Props = PropsOf<typeof TagOverflowPopover>

const TAGS = ['work', 'home', 'draft', 'old', 'misc']
const colorFor = (tag: string): string => (tag === 'work' ? '#e9687e' : 'var(--text-dim)')

async function openPopover(isReadOnly = false): Promise<Mounted<Props>> {
  const mounted = mountComponent(TagOverflowPopover, {
    tags: TAGS,
    hidden: 2,
    colorFor,
    isReadOnly
  })
  mounted.find('.more-chip').click()
  await nextTick()
  return mounted
}

describe('TagOverflowPopover', () => {
  it('says how many tags are out of sight, closed until asked', () => {
    const mounted = mountComponent(TagOverflowPopover, { tags: TAGS, hidden: 2, colorFor })
    const chip = mounted.find('.more-chip')
    expect(chip.textContent.trim()).toBe('+2')
    expect(chip.getAttribute('aria-label')).toBe('2 more tags')
    expect(chip.getAttribute('aria-expanded')).toBe('false')
    expect(mounted.findAll('.tag-more-pop, .popover-backdrop')).toEqual([])
  })

  it('opens on every tag in its colour, each with a remove button', async () => {
    const mounted = await openPopover()
    expect(mounted.find('.more-chip').getAttribute('aria-expanded')).toBe('true')
    const words = mounted.findAll('.tag-more-pop .tag-word')
    expect(words.map((word) => word.textContent.trim())).toEqual(TAGS)
    expect(words[0]?.style.getPropertyValue('--tc')).toBe('#e9687e')
    expect(mounted.findAll('.tag-more-pop .x')).toHaveLength(5)
  })

  it('asks to remove the tag whose button was pressed', async () => {
    const mounted = await openPopover()
    mounted.find('[aria-label="Remove tag draft"]').click()
    expect(mounted.emissions('remove')).toEqual([['draft']])
  })

  it('offers no remove button while read-only', async () => {
    const mounted = await openPopover(true)
    expect(mounted.findAll('.tag-more-pop .tag-word')).toHaveLength(5)
    expect(mounted.findAll('.tag-more-pop .x')).toEqual([])
  })

  it('closes on Escape', async () => {
    const mounted = await openPopover()
    mounted.find('.more-anchor').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(mounted.findAll('.tag-more-pop')).toEqual([])
  })

  it('closes on a click that began on the backdrop', async () => {
    const mounted = await openPopover()
    const backdrop = mounted.find('.popover-backdrop')
    backdrop.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    backdrop.click()
    await nextTick()
    expect(mounted.findAll('.tag-more-pop, .popover-backdrop')).toEqual([])
  })
})

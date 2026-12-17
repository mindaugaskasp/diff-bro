import { describe, expect, it } from 'vitest'
import SegmentedControl from '../../../../src/Shared/Ui/Control/SegmentedControl.vue'
import { mountComponent } from '../mountComponent'

const WORDS = [
  { id: 'split', label: 'Split' },
  { id: 'inline', label: 'Inline', badge: 3 }
]

const ICONS = [
  { id: 'grid', label: 'Grid', icon: 'grid' },
  { id: 'list', label: 'List', icon: 'list', badge: 'new', badgeLabel: 'List, new' }
]

const FIRST = 'button.seg-opt:nth-of-type(1)'
const SECOND = 'button.seg-opt:nth-of-type(2)'

describe('SegmentedControl', () => {
  it('writes each option and presses the one picked, unlabelled and roomy by default', () => {
    const mounted = mountComponent(SegmentedControl, { options: WORDS, picked: 'inline' })
    const split = mounted.find(FIRST)
    expect(split.textContent.trim()).toBe('Split')
    expect(split.getAttribute('aria-pressed')).toBe('false')
    expect(mounted.find(SECOND).getAttribute('aria-pressed')).toBe('true')
    expect(mounted.find(SECOND).classList.contains('on')).toBe(true)
    expect(split.hasAttribute('aria-label')).toBe(false)
    expect(split.hasAttribute('data-tip')).toBe(false)
    expect(mounted.findAll('.seg-label')).toEqual([])
    expect(mounted.find('.seg').hasAttribute('aria-label')).toBe(false)
    expect(mounted.find('.seg').classList.contains('compact')).toBe(false)
  })

  it('badges an option that has one', () => {
    const mounted = mountComponent(SegmentedControl, { options: WORDS, picked: 'split' })
    expect(mounted.findAll('.seg-badge').map((badge) => badge.textContent)).toEqual(['3'])
  })

  it('names the group by its label, and pins a compact row', () => {
    const mounted = mountComponent(SegmentedControl, {
      label: 'View',
      options: WORDS,
      picked: 'split',
      isCompact: true
    })
    expect(mounted.find('.seg-label').textContent).toBe('View')
    expect(mounted.find('.seg').getAttribute('aria-label')).toBe('View')
    expect(mounted.find('.seg').classList.contains('compact')).toBe(true)
  })

  it('draws an icon option as its glyph, named and tipped by its label or badge label', () => {
    const mounted = mountComponent(SegmentedControl, { options: ICONS, picked: 'grid' })
    const grid = mounted.find(FIRST)
    expect(grid.querySelector('svg.app-icon')).not.toBeNull()
    expect(grid.getAttribute('aria-label')).toBe('Grid')
    expect(grid.dataset['tip']).toBe('Grid')
    expect(mounted.find(SECOND).getAttribute('aria-label')).toBe('List, new')
    expect(mounted.find(SECOND).dataset['tip']).toBe('List')
  })

  it('says the name of the picked icon option when asked to, and of no other', async () => {
    const mounted = mountComponent(SegmentedControl, {
      options: ICONS,
      picked: 'grid',
      hasPickedName: true
    })
    expect(mounted.findAll('.seg-name').map((name) => name.textContent)).toEqual(['Grid'])
    expect(mounted.find(FIRST).querySelector('.seg-name')).not.toBeNull()
    await mounted.setProps({ picked: 'list' })
    expect(mounted.findAll('.seg-name').map((name) => name.textContent)).toEqual(['List'])
  })

  it('adds no name to an option that is already written out', () => {
    const words = mountComponent(SegmentedControl, {
      options: WORDS,
      picked: 'split',
      hasPickedName: true
    })
    expect(words.findAll('.seg-name')).toEqual([])
  })

  it('picks the option clicked', () => {
    const mounted = mountComponent(SegmentedControl, { options: WORDS, picked: 'split' })
    mounted.find(SECOND).click()
    expect(mounted.emissions('update:picked')).toEqual([['inline']])
  })
})

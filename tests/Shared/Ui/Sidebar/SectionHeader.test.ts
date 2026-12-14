import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import SectionHeader from '../../../../src/Shared/Ui/Sidebar/SectionHeader.vue'
import { mountComponent } from '../mountComponent'

describe('SectionHeader', () => {
  it('shows its title alone when it has no count and no actions', () => {
    const mounted = mountComponent(SectionHeader, { title: 'Snippets' })
    expect(mounted.find('.section-title').textContent).toBe('Snippets')
    expect(mounted.findAll('.count-chip')).toEqual([])
    expect(mounted.findAll('.actions-slot')).toEqual([])
  })

  it('shows a count beside the title, zero included', () => {
    const mounted = mountComponent(SectionHeader, { title: 'Diffs', count: 0 })
    expect(mounted.find('.count-chip').textContent).toBe('0')
  })

  it('takes a title of the parent’s own and its actions', () => {
    const mounted = mountComponent(
      SectionHeader,
      { title: 'Unused', count: 3 },
      { slots: { title: () => h('em', 'Own'), actions: () => h('button', 'Add') } }
    )
    expect(mounted.find('.section-head em').textContent).toBe('Own')
    expect(mounted.findAll('.section-title')).toEqual([])
    expect(mounted.find('.actions-slot button').textContent).toBe('Add')
  })
})

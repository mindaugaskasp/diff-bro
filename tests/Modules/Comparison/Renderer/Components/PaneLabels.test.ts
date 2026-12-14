import { describe, expect, it } from 'vitest'
import PaneLabels from '../../../../../src/Modules/Comparison/Renderer/Components/PaneLabels.vue'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

describe('PaneLabels', () => {
  it('names each loaded side, tipped with its path, split side by side', () => {
    const { typed: store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    const labels = mountComponent(PaneLabels, { store })
    expect(labels.find('.pane-labels').classList.contains('split')).toBe(true)
    const buttons = labels.findAll('button.pane-label')
    expect(buttons.map((button) => button.textContent.trim())).toEqual(['a.txt', 'b.txt'])
    expect(buttons.map((button) => button.dataset['tip'])).toEqual(['/tmp/a.txt', '/tmp/b.txt'])
    expect(buttons[1]?.getAttribute('aria-label')).toBe('Replace the Right file (b.txt)')
    expect(labels.root.querySelector('.pane-sep')).toBeNull()
  })

  it('joins the names with an arrow in one pane, tipping a side with no path with what it does', () => {
    const { typed: store } = openComparison()
    store.setViewOption('renderSideBySide', false)
    store.receive('left', { name: 'pasted', content: 'x' })
    store.receive('right', fileAt('b.txt'))
    const labels = mountComponent(PaneLabels, { store })
    expect(labels.find('.pane-labels').classList.contains('joined')).toBe(true)
    expect(labels.find('.pane-sep').textContent).toBe('↔')
    expect(labels.find('button.pane-label').dataset['tip']).toBe('Replace the Left file (pasted)')
  })

  it('replaces a side when its name is pressed', async () => {
    const { typed: store } = openComparison({ picks: [fileAt('c.txt')] })
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    store.markSaved()
    const labels = mountComponent(PaneLabels, { store })
    labels.findAll('button.pane-label')[1]?.click()
    await labels.settle()
    expect(store.right?.name).toBe('c.txt')
  })
})

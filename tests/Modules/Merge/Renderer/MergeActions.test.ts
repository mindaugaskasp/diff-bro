import { describe, expect, it } from 'vitest'
import MergeActions from '../../../../src/Modules/Merge/Renderer/MergeActions.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const BUTTONS = [
  'merge-prev',
  'merge-next',
  'merge-take-ours',
  'merge-take-theirs',
  'merge-take-both',
  'merge-take-neither',
  'merge-all-ours',
  'merge-all-theirs'
]

describe('MergeActions', () => {
  it('counts what is left and offers every way through it', () => {
    const mounted = mountComponent(MergeActions, { remaining: 2 })
    expect(mounted.find('.merge-count').textContent).toBe('2 conflicts left')
    expect(mounted.find('[data-testid="merge-prev"]').getAttribute('aria-label')).toBe(
      'Previous conflict · Shift+F7'
    )
    expect(mounted.findAll('button').map((button) => button.textContent.trim())).toEqual([
      '',
      '',
      'Yours',
      'Theirs',
      'Both',
      'Neither',
      'All yours',
      'All theirs'
    ])
  })

  it('sets the takes for every conflict apart from the takes for this one', () => {
    const mounted = mountComponent(MergeActions, { remaining: 2 })
    const order = [...mounted.find('.merge-actions').children].map(
      (child) => child.getAttribute('data-testid') ?? child.className
    )
    expect(order.slice(-4)).toEqual([
      'merge-take-neither',
      'divider',
      'merge-all-ours',
      'merge-all-theirs'
    ])
  })

  it('offers nothing while disabled', () => {
    const mounted = mountComponent(MergeActions, { remaining: 0, isDisabled: true })
    expect(mounted.find('.merge-count').textContent).toBe('Nothing left to resolve')
    expect(mounted.findAll('button').every((button) => button.hasAttribute('disabled'))).toBe(true)
  })

  it('asks to step, to take a side here and to take a side everywhere, on every click', () => {
    const mounted = mountComponent(MergeActions, { remaining: 1 })
    for (const testId of [...BUTTONS, ...BUTTONS]) mounted.find(`[data-testid="${testId}"]`).click()
    expect(mounted.emissions('step')).toEqual([[-1], [1], [-1], [1]])
    expect(mounted.emissions('take').map(([choice]) => choice)).toEqual([
      'ours',
      'theirs',
      'both',
      'neither',
      'ours',
      'theirs',
      'both',
      'neither'
    ])
    expect(mounted.emissions('all')).toEqual([['ours'], ['theirs'], ['ours'], ['theirs']])
  })
})

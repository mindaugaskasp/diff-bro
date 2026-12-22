import { describe, expect, it } from 'vitest'
import MergeTakeOverlay from '../../../../src/Modules/Merge/Renderer/MergeTakeOverlay.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const BUTTONS = [
  { index: 0, top: 20, isDim: false },
  { index: 3, top: 140, isDim: true }
]

const arrowOf = (side: 'ours' | 'theirs'): string =>
  mountComponent(MergeTakeOverlay, { side, buttons: BUTTONS }).find(
    `.merge-takes.${side} svg`,
    SVGSVGElement
  ).innerHTML

const shapeOf = (button: HTMLElement): object => ({
  label: button.getAttribute('aria-label'),
  top: button.style.top,
  isDim: button.classList.contains('dim')
})

describe('MergeTakeOverlay', () => {
  it('puts a button beside each region our side holds, pointing into the result', () => {
    const mounted = mountComponent(MergeTakeOverlay, { side: 'ours', buttons: BUTTONS })
    expect(mounted.findAll('button').map(shapeOf)).toEqual([
      { label: 'Take yours', top: '20px', isDim: false },
      { label: 'Take yours', top: '140px', isDim: true }
    ])
  })

  it('points the two sides the opposite way', () => {
    expect(arrowOf('ours')).not.toBe(arrowOf('theirs'))
  })

  it('names their side and asks to take the region of the button pressed', () => {
    const mounted = mountComponent(MergeTakeOverlay, { side: 'theirs', buttons: BUTTONS })
    expect(mounted.find('.merge-takes').classList.contains('theirs')).toBe(true)
    for (const testId of ['merge-take-theirs-3', 'merge-take-theirs-3', 'merge-take-theirs-0']) {
      mounted.find(`[data-testid="${testId}"]`).click()
    }
    expect(mounted.emissions('take')).toEqual([[3], [3], [0]])
    expect(mounted.find('button').getAttribute('data-tip')).toBe('Take theirs')
  })
})

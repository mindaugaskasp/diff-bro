import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { WindowTooltip } from '../../../../src/Shared/Ui/Tooltip/WindowTooltip'

const anchorWith = (tip: string | null): HTMLElement => {
  const anchor = document.createElement('button')
  if (tip !== null) anchor.dataset['tip'] = tip
  document.body.append(anchor)
  return anchor
}

const over = (target: EventTarget | null): Event => {
  const moved = new Event('mouseover')
  Object.defineProperty(moved, 'target', { ['value']: target })
  return moved
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('a pointer over a control with a tip', () => {
  it('shows the tip after a pause, placed under the control and nudged once measured', async () => {
    const tip = new WindowTooltip()
    tip.holdBubble(document.createElement('div'))
    tip.onOver(over(anchorWith('Copy')))
    expect(tip.text.value).toBe('')
    vi.advanceTimersByTime(300)
    await nextTick()
    expect([tip.text.value, tip.style.value === null]).toEqual(['Copy', false])
  })

  it('shows it on focus too, and nothing for a tip left empty or a target that is no element', () => {
    const tip = new WindowTooltip()
    tip.holdBubble('not an element')
    tip.onFocus(over(anchorWith('Paste')))
    tip.onFocus(over(anchorWith('')))
    tip.onFocus(over(null))
    vi.advanceTimersByTime(300)
    expect(tip.text.value).toBe('Paste')
  })
})

describe('the pointer leaving', () => {
  it('hides the tip from its control, and not from elsewhere', () => {
    const tip = new WindowTooltip()
    tip.onOver(over(anchorWith('Copy')))
    vi.advanceTimersByTime(300)
    tip.onOut(over(document.body))
    expect(tip.text.value).toBe('Copy')
    tip.onOut(over(anchorWith('Copy')))
    expect(tip.text.value).toBe('')
    tip.onOver(over(document.body))
    expect(tip.text.value).toBe('')
  })
})

describe('moving from one tip to the next', () => {
  it('shows the next at once while the last one has only just gone', () => {
    const tip = new WindowTooltip()
    tip.onOver(over(anchorWith('Copy')))
    vi.advanceTimersByTime(300)
    tip.onOut(over(anchorWith('Copy')))
    vi.advanceTimersByTime(399)
    tip.onOver(over(anchorWith('Paste')))
    expect(tip.text.value).toBe('Paste')
  })

  it('swaps the words at once while a tip still shows', () => {
    const tip = new WindowTooltip()
    tip.onOver(over(anchorWith('Copy')))
    vi.advanceTimersByTime(300)
    tip.onFocus(over(anchorWith('Paste')))
    expect(tip.text.value).toBe('Paste')
  })

  it('waits the pause again once the last one has been gone a while', () => {
    const tip = new WindowTooltip()
    tip.onOver(over(anchorWith('Copy')))
    vi.advanceTimersByTime(300)
    tip.onOut(over(anchorWith('Copy')))
    vi.advanceTimersByTime(400)
    tip.onOver(over(anchorWith('Paste')))
    expect(tip.text.value).toBe('')
    vi.advanceTimersByTime(300)
    expect(tip.text.value).toBe('Paste')
  })

  it('is not warmed by acting on the control, so focus that follows waits the pause', () => {
    const tip = new WindowTooltip()
    const row = anchorWith('Open')
    tip.onOver(over(row))
    vi.advanceTimersByTime(300)
    tip.hide()
    tip.onFocus(over(row))
    expect(tip.text.value).toBe('')
  })

  it('is not warmed by a tip that never showed', () => {
    const tip = new WindowTooltip()
    tip.onOver(over(anchorWith('Copy')))
    vi.advanceTimersByTime(100)
    tip.onOut(over(anchorWith('Copy')))
    tip.onOver(over(anchorWith('Paste')))
    expect(tip.text.value).toBe('')
  })
})

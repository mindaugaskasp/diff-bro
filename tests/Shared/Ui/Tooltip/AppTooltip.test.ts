import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import AppTooltip from '../../../../src/Shared/Ui/Tooltip/AppTooltip.vue'
import { mountComponent } from '../mountComponent'

const TIP_DELAY_MS = 300

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

function anchorWith(tip: string): HTMLElement {
  const anchor = document.createElement('button')
  anchor.dataset['tip'] = tip
  document.body.append(anchor)
  return anchor
}

async function hoverTip(tip: string): Promise<void> {
  const anchor = anchorWith(tip)
  anchor.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
  vi.advanceTimersByTime(TIP_DELAY_MS)
  await nextTick()
  await nextTick()
  anchor.remove()
}

const bubbles = (): Element[] => [...document.body.querySelectorAll('.tip-bubble')]

describe('AppTooltip', () => {
  it('draws the tip of a hovered control in the body, placed once measured', async () => {
    mountComponent(AppTooltip, { isCapturing: false })
    expect(bubbles()).toEqual([])
    await hoverTip('Copy')
    const [bubble] = bubbles()
    expect(bubble?.textContent.trim()).toBe('Copy')
    expect(bubble?.getAttribute('role')).toBe('tooltip')
    expect(bubble?.parentElement).toBe(document.body)
    expect(bubble?.getAttribute('style')).toContain('left')
  })

  it('hides the tip while a picture is being taken', async () => {
    const mounted = mountComponent(AppTooltip, { isCapturing: true })
    await hoverTip('Copy')
    expect(bubbles()).toEqual([])
    await mounted.setProps({ isCapturing: false })
    expect(bubbles()).toHaveLength(1)
    await mounted.setProps({ isCapturing: true })
    await mounted.setProps({ isCapturing: false })
    expect(bubbles()).toEqual([])
  })
})

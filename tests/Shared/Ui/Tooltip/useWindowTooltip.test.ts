import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { useWindowTooltip } from '../../../../src/Shared/Ui/Tooltip/useWindowTooltip'
import { mountedIn } from '../mountedIn'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const shownOn = (anchor: HTMLElement, name: string): void => {
  anchor.dispatchEvent(new Event(name, { bubbles: true }))
  vi.advanceTimersByTime(300)
}

describe('the window tooltip', () => {
  it('follows the pointer and focus, ends on any act, and hides while a picture is taken', async () => {
    const isCapturing = ref(false)
    const anchor = document.createElement('button')
    anchor.dataset['tip'] = 'Copy'
    document.body.append(anchor)
    const { answer: tip, unmount } = mountedIn(() => useWindowTooltip(() => isCapturing.value))
    shownOn(anchor, 'mouseover')
    expect(tip.text.value).toBe('Copy')
    anchor.dispatchEvent(new Event('mouseout', { bubbles: true }))
    shownOn(anchor, 'focusin')
    anchor.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(tip.text.value).toBe('')
    shownOn(anchor, 'mouseover')
    isCapturing.value = true
    await nextTick()
    expect(tip.text.value).toBe('')
    isCapturing.value = false
    await nextTick()
    unmount()
    shownOn(anchor, 'mouseover')
    expect(tip.text.value).toBe('')
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useHoverReveal } from './subject'

const ignore = (): void => undefined

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useHoverReveal', () => {
  it('opens on enter and closes a moment after leave', () => {
    const reveal = useHoverReveal({ closeMs: 120 })
    reveal.enter()
    expect(reveal.open.value).toBe(true)
    reveal.leave()
    expect(reveal.open.value).toBe(true)
    vi.advanceTimersByTime(120)
    expect(reveal.open.value).toBe(false)
  })

  it('stays open when the pointer travels into the popover', () => {
    const reveal = useHoverReveal({ closeMs: 120 })
    reveal.enter()
    reveal.leave()
    reveal.enter()
    vi.advanceTimersByTime(500)
    expect(reveal.open.value).toBe(true)
  })

  it('Escape closes it at once', () => {
    const reveal = useHoverReveal()
    reveal.enter()
    reveal.onKeydown({ key: 'Escape', stopPropagation: ignore })
    expect(reveal.open.value).toBe(false)
  })

  // Hover moves no focus, so the key arrives at the window, not at the popover.
  it('Escape anywhere closes it while it is open, and is not listened for after', () => {
    const reveal = useHoverReveal()
    reveal.enter()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(reveal.open.value).toBe(false)
    const spy = vi.spyOn(window, 'removeEventListener')
    reveal.enter()
    reveal.leave()
    vi.advanceTimersByTime(500)
    expect(spy).toHaveBeenCalledWith('keydown', expect.any(Function), true)
  })

  it('ignores other keys', () => {
    const reveal = useHoverReveal()
    reveal.enter()
    reveal.onKeydown({ key: 'a' })
    expect(reveal.open.value).toBe(true)
  })

  it('closes after 120ms by default', () => {
    const reveal = useHoverReveal()
    reveal.enter()
    reveal.leave()
    vi.advanceTimersByTime(119)
    expect(reveal.open.value).toBe(true)
    vi.advanceTimersByTime(1)
    expect(reveal.open.value).toBe(false)
  })

  it('keeps the Escape to itself, and lets it pass while closed', () => {
    const reveal = useHoverReveal()
    const stopPropagation = vi.fn()
    reveal.onKeydown({ key: 'Escape', stopPropagation })
    expect(stopPropagation).not.toHaveBeenCalled()
    reveal.enter()
    reveal.onKeydown({ key: 'Escape', stopPropagation })
    expect(stopPropagation).toHaveBeenCalledOnce()
  })
})

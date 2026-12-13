import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useCopyFeedback } from '../../../../src/Shared/Ui/Control/useCopyFeedback'

describe('useCopyFeedback', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the copy for its duration and then clears itself', () => {
    const { copied, flash } = useCopyFeedback(1000)
    expect(copied.value).toBe(false)
    flash()
    expect(copied.value).toBe(true)
    vi.advanceTimersByTime(999)
    expect(copied.value).toBe(true)
    vi.advanceTimersByTime(1)
    expect(copied.value).toBe(false)
  })

  it('clears after 1.2 seconds unless told otherwise', () => {
    const { copied, flash } = useCopyFeedback()
    flash()
    vi.advanceTimersByTime(1199)
    expect(copied.value).toBe(true)
    vi.advanceTimersByTime(1)
    expect(copied.value).toBe(false)
  })

  it('restarts the timer on a repeat flash, and never clears early', () => {
    const { copied, flash } = useCopyFeedback(1000)
    flash()
    vi.advanceTimersByTime(800)
    flash()
    vi.advanceTimersByTime(800)
    expect(copied.value).toBe(true)
    vi.advanceTimersByTime(200)
    expect(copied.value).toBe(false)
  })

  it('cancels the state and the pending timer at once', () => {
    const { copied, flash, cancel } = useCopyFeedback(1000)
    flash()
    cancel()
    expect(copied.value).toBe(false)
    flash()
    cancel()
    vi.advanceTimersByTime(1000)
    expect(copied.value).toBe(false)
  })

  it('stops a pending timer when its scope is disposed, so nothing writes after unmount', () => {
    const scope = effectScope()
    const feedback = scope.run(() => useCopyFeedback(1000))
    feedback?.flash()
    scope.stop()
    vi.advanceTimersByTime(1000)
    expect(feedback?.copied.value).toBe(true)
  })

  // Several panels need to record which button was pressed, so a flash takes a mark.
  it('records which mark was copied, and clears to false', () => {
    const { copied, flash } = useCopyFeedback(1000)
    flash('sha256')
    expect(copied.value).toBe('sha256')
    vi.advanceTimersByTime(1000)
    expect(copied.value).toBe(false)
  })

  it('does not let a first mark’s timer blank a second', () => {
    const { copied, flash } = useCopyFeedback(1000)
    flash('a')
    vi.advanceTimersByTime(800)
    flash('b')
    vi.advanceTimersByTime(400)
    expect(copied.value).toBe('b')
    vi.advanceTimersByTime(700)
    expect(copied.value).toBe(false)
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RowTimers } from '../../../../src/App/RendererProcess/Window/RowTimers'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('RowTimers', () => {
  it('ends a wait after its time, once', () => {
    const ended = vi.fn()
    new RowTimers().afterMove(100, ended)
    vi.advanceTimersByTime(99)
    expect(ended).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(ended).toHaveBeenCalledOnce()
  })

  it('restarts a wait asked for again, dropping the first', () => {
    const timers = new RowTimers()
    const first = vi.fn()
    const second = vi.fn()
    timers.afterNotice(100, first)
    vi.advanceTimersByTime(50)
    timers.afterNotice(100, second)
    vi.advanceTimersByTime(100)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledOnce()
  })

  it('keeps the move and the notice apart', () => {
    const timers = new RowTimers()
    const moved = vi.fn()
    const noticed = vi.fn()
    timers.afterMove(100, moved)
    timers.afterNotice(100, noticed)
    vi.advanceTimersByTime(100)
    expect(moved).toHaveBeenCalledOnce()
    expect(noticed).toHaveBeenCalledOnce()
  })
})

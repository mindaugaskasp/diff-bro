import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { platformTimers } from '../../../../../src/Modules/LAN/Infrastructure/Pairing/platformTimers'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('platformTimers', () => {
  it('runs what it was set, once, after the delay', () => {
    const ran: string[] = []
    const timers = platformTimers()
    timers.set(() => ran.push('first'), 100)
    vi.advanceTimersByTime(99)
    expect(ran).toEqual([])
    vi.advanceTimersByTime(1)
    vi.advanceTimersByTime(1000)
    expect(ran).toEqual(['first'])
  })

  it('does not run what was cleared, and clears only the one named', () => {
    const ran: string[] = []
    const timers = platformTimers()
    const cleared = timers.set(() => ran.push('cleared'), 100)
    timers.set(() => ran.push('kept'), 100)
    timers.clear(cleared)
    timers.clear(cleared)
    vi.advanceTimersByTime(100)
    expect(ran).toEqual(['kept'])
  })

  it('ignores a clear of anything it did not hand out', () => {
    const ran: string[] = []
    const timers = platformTimers()
    timers.set(() => ran.push('kept'), 100)
    for (const stranger of [null, undefined, 7, 'timer', Symbol('timer')]) timers.clear(stranger)
    vi.advanceTimersByTime(100)
    expect(ran).toEqual(['kept'])
  })
})

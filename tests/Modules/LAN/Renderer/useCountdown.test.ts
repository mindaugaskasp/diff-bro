import { afterEach, describe, expect, it, vi } from 'vitest'
import { useCountdown } from '../../../../src/Modules/LAN/Renderer/useCountdown'
import { mountedIn } from '../../../Shared/Ui/mountedIn'

const NOW = 1_700_000_000_000

afterEach(() => {
  vi.useRealTimers()
})

describe('useCountdown', () => {
  it('counts down to a moment, and stops ticking once unmounted', async () => {
    vi.useFakeTimers({ now: NOW })
    const { answer: left, unmount } = mountedIn(() => useCountdown(() => NOW + 61_000))
    expect(left.value).toBe('1:01')
    await vi.advanceTimersByTimeAsync(1000)
    expect(left.value).toBe('1:00')
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

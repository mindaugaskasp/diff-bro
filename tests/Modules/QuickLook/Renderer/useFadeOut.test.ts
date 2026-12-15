import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFadeOut } from '../../../../src/Modules/QuickLook/Renderer/useFadeOut'
import { useLauncherHandoff } from '../../../../src/Modules/QuickLook/Renderer/useLauncherHandoff'

const FADE_MS = 160
const REDUCED_MS = 20
const PAUSE_MS = 350

let isReduced = false

beforeEach(() => {
  vi.useFakeTimers()
  isReduced = false
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' && isReduced
  }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the card leaving', () => {
  it('fades first where motion is allowed, and stays faded', () => {
    const exit = vi.fn()
    const fading = useFadeOut()
    fading.fadeOutThen(exit)
    expect([fading.isClosing.value, exit.mock.calls.length]).toEqual([true, 0])
    vi.advanceTimersByTime(FADE_MS - 1)
    expect(exit).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect([fading.isClosing.value, exit.mock.calls.length]).toEqual([true, 1])
  })

  it('goes within a frame where motion is reduced, already faded so no full frame is kept', () => {
    const exit = vi.fn()
    const fading = useFadeOut()
    isReduced = true
    fading.fadeOutThen(exit)
    expect([fading.isClosing.value, exit.mock.calls.length]).toEqual([true, 0])
    vi.advanceTimersByTime(REDUCED_MS)
    expect(exit).toHaveBeenCalledOnce()
  })

  it('a reset cancels the exit and shows the card again', () => {
    const exit = vi.fn()
    const fading = useFadeOut()
    fading.fadeOutThen(exit)
    fading.reset()
    vi.advanceTimersByTime(FADE_MS)
    expect([fading.isClosing.value, exit.mock.calls.length]).toEqual([false, 0])
  })
})

describe('the pause after a copy', () => {
  it('shows the cue briefly, then fades the card away', async () => {
    const hide = vi.fn()
    const taking = useLauncherHandoff(
      {
        load: async () => Promise.resolve('body'),
        copyText: async () => Promise.resolve({ ok: true }),
        hide
      },
      { value: [{ kind: 'snippet', id: 'a', name: 'A' }] }
    )
    await taking.copy(0)
    await vi.advanceTimersByTimeAsync(PAUSE_MS - 1)
    expect(taking.isClosing.value).toBe(false)
    await vi.advanceTimersByTimeAsync(1 + FADE_MS)
    expect(hide).toHaveBeenCalledOnce()
  })
})

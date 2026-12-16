import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLauncherHandoff } from '../../../../src/Modules/QuickLook/Renderer/useLauncherHandoff'

const CLOSE_ANIM_MS = 160

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

function handoff(): ReturnType<typeof useLauncherHandoff> & { readonly hide: () => void } {
  const hide = vi.fn()
  const taking = useLauncherHandoff(
    {
      load: async () => Promise.resolve('body'),
      copyText: async () => Promise.resolve({ ok: true }),
      hide
    },
    { value: [{ kind: 'snippet', id: 'a', name: 'Alpha' }] }
  )
  return { ...taking, hide }
}

describe('the fade before the launcher hides', () => {
  it('hides only once the fade has run', () => {
    const { isClosing, animateOut, hide } = handoff()
    animateOut()
    expect(isClosing.value).toBe(true)
    expect(hide).not.toHaveBeenCalled()
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(hide).toHaveBeenCalledTimes(1)
  })

  // Windows shows a hidden window's last frame again: it must be the empty one.
  it('stays faded after the hide until the next summons resets it', () => {
    const { isClosing, animateOut, reset } = handoff()
    animateOut()
    vi.advanceTimersByTime(CLOSE_ANIM_MS * 3)
    expect(isClosing.value).toBe(true)
    reset()
    expect(isClosing.value).toBe(false)
  })

  it('a summons mid-fade cancels the pending hide', () => {
    const { animateOut, reset, hide } = handoff()
    animateOut()
    vi.advanceTimersByTime(CLOSE_ANIM_MS / 2)
    reset()
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(hide).not.toHaveBeenCalled()
  })

  it('ignores a second dismissal while one is fading', () => {
    const { animateOut, hide } = handoff()
    animateOut()
    animateOut()
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(hide).toHaveBeenCalledTimes(1)
  })

  it('runs the given exit in place of the hide', () => {
    const { fadeOutThen, hide } = handoff()
    const open = vi.fn()
    fadeOutThen(open)
    vi.advanceTimersByTime(CLOSE_ANIM_MS - 1)
    expect(open).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(open).toHaveBeenCalledTimes(1)
    expect(hide).not.toHaveBeenCalled()
  })

  it('a copy confirms, then fades the launcher out', async () => {
    const { copy, copyCue, isClosing, hide } = handoff()
    await copy(0)
    expect(copyCue.value).toEqual({ name: 'Alpha' })
    vi.advanceTimersByTime(900)
    expect(isClosing.value).toBe(true)
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(hide).toHaveBeenCalledTimes(1)
  })
  it('a summons in the pause after a copy keeps the card it brought back', async () => {
    const { copy, reset, isClosing, hide } = handoff()
    await copy(0)
    vi.advanceTimersByTime(300)
    reset()
    vi.advanceTimersByTime(2000)
    expect(isClosing.value).toBe(false)
    expect(hide).not.toHaveBeenCalled()
  })
})

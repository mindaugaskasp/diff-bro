import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useQuickLookHandoff } from '../../../src/renderer/src/composables/useQuickLookHandoff'

const CLOSE_ANIM_MS = 160
let dismissFromMain

beforeEach(() => {
  vi.useFakeTimers()
  window.api = {
    quickLookHide: vi.fn(),
    copyText: vi.fn(async () => ({ ok: true })),
    onQuickLookDismiss: vi.fn((handler) => {
      dismissFromMain = handler
    })
  }
})

afterEach(() => {
  vi.useRealTimers()
  delete window.api
})

const handoff = () =>
  useQuickLookHandoff({
    snippets: { load: async () => 'body' },
    results: ref([{ kind: 'snippet', id: 'a', name: 'Alpha' }])
  })

describe('the fade before the launcher hides', () => {
  it('hides only once the fade has run', () => {
    const { closing, animateOut } = handoff()
    animateOut()
    expect(closing.value).toBe(true)
    expect(window.api.quickLookHide).not.toHaveBeenCalled()
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(window.api.quickLookHide).toHaveBeenCalledTimes(1)
  })

  // Windows re-presents the last frame on the next show: it must be the empty one.
  it('stays faded after the hide until the next summon resets it', () => {
    const { closing, animateOut, reset } = handoff()
    animateOut()
    vi.advanceTimersByTime(CLOSE_ANIM_MS * 3)
    expect(closing.value).toBe(true)
    reset()
    expect(closing.value).toBe(false)
  })

  // A second press of the chord mid-fade summons it back; the old hide must not land.
  it('a summon mid-fade cancels the pending hide', () => {
    const { animateOut, reset } = handoff()
    animateOut()
    vi.advanceTimersByTime(CLOSE_ANIM_MS / 2)
    reset()
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(window.api.quickLookHide).not.toHaveBeenCalled()
  })

  it('ignores a second dismissal while one is fading', () => {
    const { animateOut } = handoff()
    animateOut()
    animateOut()
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(window.api.quickLookHide).toHaveBeenCalledTimes(1)
  })

  it('runs the given exit in place of the hide', () => {
    const { animateOut } = handoff()
    const open = vi.fn()
    animateOut(open)
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(open).toHaveBeenCalledTimes(1)
    expect(window.api.quickLookHide).not.toHaveBeenCalled()
  })

  it('opens a result in the main window only once the card has faded', () => {
    window.api.quickLookOpen = vi.fn()
    const { openInApp } = handoff()
    openInApp({ kind: 'snippet', id: 'a', name: 'Alpha' })
    expect(window.api.quickLookOpen).not.toHaveBeenCalled()
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(window.api.quickLookOpen).toHaveBeenCalledWith({ kind: 'snippet', id: 'a' })
  })

  it('fades out when main asks for the dismissal', () => {
    const { closing } = handoff()
    dismissFromMain()
    expect(closing.value).toBe(true)
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(window.api.quickLookHide).toHaveBeenCalledTimes(1)
  })

  it('a copy confirms, then fades the launcher out', async () => {
    const { copy, copiedName, closing } = handoff()
    await copy(0)
    expect(copiedName.value).toBe('Alpha')
    vi.advanceTimersByTime(900)
    expect(closing.value).toBe(true)
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(window.api.quickLookHide).toHaveBeenCalledTimes(1)
  })
})

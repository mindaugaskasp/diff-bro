import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLogClear } from '../../../../src/Modules/Settings/Renderer/useLogClear'
import { mountedIn } from '../../../Shared/Ui/mountedIn'

describe('deleting the logs', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('arms on the first press and deletes nothing', () => {
    const clear = vi.fn(async () => Promise.resolve())
    const { answer, unmount } = mountedIn(() => useLogClear(clear))
    expect(answer.label.value).toBe('Delete logs')
    answer.request()
    expect(answer.isArmed.value).toBe(true)
    expect(answer.label.value).toBe('Confirm delete')
    expect(clear).not.toHaveBeenCalled()
    unmount()
  })

  it('deletes on the second press, says so, then offers it again', async () => {
    const clear = vi.fn(async () => Promise.resolve())
    const { answer, unmount } = mountedIn(() => useLogClear(clear))
    answer.request()
    answer.request()
    await vi.advanceTimersByTimeAsync(0)
    expect(answer.label.value).toBe('Deleted')
    expect(clear).toHaveBeenCalledTimes(1)
    expect(answer.isArmed.value).toBe(false)
    vi.advanceTimersByTime(1499)
    expect(answer.label.value).toBe('Deleted')
    vi.advanceTimersByTime(1)
    expect(answer.label.value).toBe('Delete logs')
    unmount()
  })
})

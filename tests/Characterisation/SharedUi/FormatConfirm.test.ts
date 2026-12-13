import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useFormatConfirm } from './subject'

describe('useFormatConfirm', () => {
  it('formats a new draft at once, without asking', () => {
    const run = vi.fn()
    const format = useFormatConfirm({ isSaved: ref(false), run })
    format.request()
    expect(run).toHaveBeenCalledTimes(1)
    expect(format.asking.value).toBe(false)
  })

  it('asks first on a saved snippet, and formats only on confirm', () => {
    const run = vi.fn()
    const format = useFormatConfirm({ isSaved: ref(true), run })
    format.request()
    expect(run).not.toHaveBeenCalled()
    expect(format.asking.value).toBe(true)
    format.confirm()
    expect(run).toHaveBeenCalledTimes(1)
    expect(format.asking.value).toBe(false)
  })

  it('cancel leaves the content alone', () => {
    const run = vi.fn()
    const format = useFormatConfirm({ isSaved: ref(true), run })
    format.request()
    format.cancel()
    expect(run).not.toHaveBeenCalled()
    expect(format.asking.value).toBe(false)
  })
})

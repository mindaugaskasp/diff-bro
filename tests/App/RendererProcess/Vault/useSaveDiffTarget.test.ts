import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSaveDiffTarget } from '../../../../src/App/RendererProcess/Vault/useSaveDiffTarget'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  useTabsStore().init()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the name a pasted comparison is offered', () => {
  it('reads Pasted text and the time it is saved', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 13, 9, 5))
    useDiffStore().mode = 'paste'
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    expect(useSaveDiffTarget().initial().name).toBe(`Pasted text (${time})`)
  })
})

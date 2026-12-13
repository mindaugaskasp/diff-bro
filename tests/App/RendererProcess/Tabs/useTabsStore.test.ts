import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'

const STORED = 'diffbro.session'
const refuse = async (): Promise<never> => Promise.reject(new Error('bad request'))
const side = (name: string): { name: string; path: string; content: string } => ({
  name,
  path: `/tmp/${name}`,
  content: 'x'
})

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('the open tabs, where main refuses the request itself', () => {
  it('writes no session', async () => {
    Reflect.set(window, 'api', { sealText: refuse })
    const tabs = useTabsStore()
    tabs.init()
    tabs.isSessionRead = true
    Object.assign(useDiffStore(), { left: side('a.txt'), right: side('b.txt') })
    await tabs.saveSession()
    expect(localStorage.getItem(STORED)).toBeNull()
  })

  it('keeps the stored session, and writes nothing over it', async () => {
    const sealed = JSON.stringify({ version: 1, iv: 'iv', data: 'sealed' })
    localStorage.setItem(STORED, sealed)
    Reflect.set(window, 'api', {
      openText: refuse,
      sealText: async () => Promise.resolve({ ok: true, value: { iv: 'iv', data: 'new' } })
    })
    const tabs = useTabsStore()
    tabs.init()
    await expect(tabs.restoreSession()).resolves.toBe(0)
    Object.assign(useDiffStore(), { left: side('a.txt'), right: side('b.txt') })
    await tabs.saveSession()
    expect([tabs.isSessionRead, localStorage.getItem(STORED)]).toEqual([false, sealed])
  })
})

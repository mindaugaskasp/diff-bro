import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openTourSample } from '../../../../src/App/RendererProcess/Onboarding/openTourSample'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'

const PAIR = [
  { name: 'config-v1.json', content: '{}' },
  { name: 'config-v2.json', content: '{"a":1}' }
]

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('the sample pair, where main has none', () => {
  it('is not opened', async () => {
    Reflect.set(window, 'api', { demoFiles: async () => Promise.resolve(null) })
    useTabsStore().init()
    expect(await openTourSample()).toBeNull()
  })
})

describe('the sample pair, with no tab to take it', () => {
  it('is not opened', async () => {
    Reflect.set(window, 'api', { demoFiles: async () => Promise.resolve(PAIR) })
    expect([await openTourSample(), useDiffStore().left]).toEqual([null, null])
  })
})

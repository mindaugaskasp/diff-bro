import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prepareTour } from '../../../../src/App/RendererProcess/Onboarding/prepareTour'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('the Diagrams tour, where the library cannot take its examples', () => {
  it('is not readied', async () => {
    Reflect.set(window, 'api', {
      sealText: async () => Promise.resolve({ ok: false, error: { code: 'x' } })
    })
    expect(await prepareTour('diagrams')).toBeNull()
  })
})

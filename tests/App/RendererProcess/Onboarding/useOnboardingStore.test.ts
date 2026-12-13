import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useOnboardingStore } from '../../../../src/App/RendererProcess/Onboarding/useOnboardingStore'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  Reflect.deleteProperty(window, 'api')
})

describe('a window with no bridge to main', () => {
  it('runs as version 0.0.0', () => {
    useOnboardingStore().init()
    expect(JSON.parse(localStorage.getItem('diffbro.onboarding') ?? 'null')).toMatchObject({
      version: '0.0.0'
    })
  })
})

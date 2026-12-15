import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { useCoachMark } from '../../../../src/Modules/Onboarding/renderer'
import { storeOf } from './onboardingStoreOf'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('the coach mark with no tour running', () => {
  it('rings nothing and is not drawn, even when measured again', () => {
    const scope = effectScope()
    const mark = scope.run(() =>
      useCoachMark(storeOf().tour, { measure: () => null, activeTabId: () => null })
    )
    mark?.remeasure()
    expect([mark?.step.value, mark?.rings.value, mark?.visible.value]).toEqual([null, [], false])
    scope.stop()
  })
})

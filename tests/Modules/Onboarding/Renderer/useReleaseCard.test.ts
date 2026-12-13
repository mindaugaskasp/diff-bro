import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { useReleaseCard } from '../../../../src/Modules/Onboarding/renderer'
import { storeOf } from './onboardingStoreOf'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('the release card with no tour on it', () => {
  it('has no tour, no version, and is not shown', () => {
    const scope = effectScope()
    const card = scope.run(() => useReleaseCard(storeOf().tour, { isDialogOpen: () => true }))
    expect([card?.single.value, card?.version.value, card?.visible.value]).toEqual([
      null,
      '',
      false
    ])
    scope.stop()
  })
})

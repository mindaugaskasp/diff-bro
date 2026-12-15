import { describe, expect, it } from 'vitest'
import OnboardingToursSettings from '../../../../src/App/RendererProcess/Onboarding/OnboardingToursSettings.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

describe('OnboardingToursSettings', () => {
  it('passes on the tour the reader asks to take', () => {
    const mounted = mountComponent(OnboardingToursSettings, {})
    const row = mounted.find('.tour-row')
    row.querySelector('button')?.click()
    expect(mounted.emissions('take')).toEqual([[row.dataset['tourRow']]])
  })
})

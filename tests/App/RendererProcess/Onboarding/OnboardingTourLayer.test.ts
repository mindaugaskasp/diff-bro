import { afterEach, describe, expect, it } from 'vitest'
import OnboardingTourLayer from '../../../../src/App/RendererProcess/Onboarding/OnboardingTourLayer.vue'
import { useOnboardingStore } from '../../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const FIND_STEP = 2

function placeSearchField(): HTMLElement {
  const field = document.createElement('div')
  field.dataset['tour'] = 'search'
  field.getBoundingClientRect = (): DOMRect => new DOMRect(20, 40, 200, 30)
  document.body.append(field)
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: (): Element => field
  })
  return field
}

afterEach(() => {
  Reflect.deleteProperty(document, 'elementFromPoint')
})

describe('OnboardingTourLayer', () => {
  it('coaches the search step with the quick look-up’s own keys', async () => {
    const field = placeSearchField()
    const mounted = mountComponent(OnboardingTourLayer, {})
    useSettingsStore().quickLookShortcut = 'Alt+Shift+Space'
    useOnboardingStore().running = { id: 'core', index: FIND_STEP, tabId: null }
    await mounted.settle()
    const keys = mounted.findAll('.cm-keys kbd').map((key) => key.textContent)
    field.remove()
    expect(keys).toEqual(['Alt', 'Shift', 'Space'])
  })
})

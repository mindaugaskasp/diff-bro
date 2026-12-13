import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type EffectScope, effectScope, nextTick } from 'vue'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { OPEN_DIALOG_COUNT } from '../../../src/Shared/Ui/Dialog/openDialogCount'
import { type ReleaseOfferView, type Tour, useReleaseOffer } from './composablesSubject'

const releaseTour = (id: string, introducedIn: string): Tour => ({
  id,
  introducedIn,
  release: true,
  nameKey: 'onboarding.snippets.name',
  labelKey: 'onboarding.snippets.label',
  summaryKey: 's',
  hue: 'snippet',
  icon: 'code',
  steps: [{ id: 'one', advanceOn: 'fixture-one', target: '[data-tour="search"]', titleKey: 't' }]
})

interface OfferDesk {
  tour: ReturnType<typeof useOnboardingStore>
  offer: ReleaseOfferView
}

const scopes: EffectScope[] = []

const setup = (): OfferDesk => {
  setActivePinia(createPinia())
  localStorage.clear()
  localStorage.setItem(
    'diffbro.onboarding',
    JSON.stringify({ schema: 2, offerTours: true, tours: {}, offer: false, version: '0.16.0' })
  )
  Reflect.set(window, 'api', { appVersion: '0.17.0' })
  const tour = useOnboardingStore()
  tour.init()
  const scope = effectScope()
  scopes.push(scope)
  const offer = scope.run(() => useReleaseOffer())
  if (!offer) throw new Error('the offer did not mount')
  return { tour, offer }
}

let desk: OfferDesk

beforeEach(() => {
  OPEN_DIALOG_COUNT.value = 0
  desk = setup()
})
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  Reflect.deleteProperty(window, 'api')
})

describe('the release card', () => {
  it('shows a release tour the user has not seen', async () => {
    desk.tour.registry.push(releaseTour('run', '0.17.0'))
    await nextTick()
    expect(desk.offer.visible.value).toBe(true)
    expect(desk.offer.single.value?.id).toBe('run')
  })

  it('waits while a dialog is open, and shows once it closes', async () => {
    OPEN_DIALOG_COUNT.value += 1
    desk.tour.registry.push(releaseTour('run', '0.17.0'))
    await nextTick()
    expect(desk.tour.releaseCard).toBeNull()
    OPEN_DIALOG_COUNT.value -= 1
    await nextTick()
    expect(desk.offer.visible.value).toBe(true)
  })

  it('waits while a tour runs', async () => {
    desk.tour.start('core')
    desk.tour.registry.push(releaseTour('run', '0.17.0'))
    await nextTick()
    expect(desk.offer.visible.value).toBe(false)
    desk.tour.skip()
    await nextTick()
    expect(desk.offer.visible.value).toBe(true)
  })

  it('hides behind a dialog opened over it, and comes back', async () => {
    desk.tour.registry.push(releaseTour('run', '0.17.0'))
    await nextTick()
    OPEN_DIALOG_COUNT.value += 1
    expect(desk.offer.visible.value).toBe(false)
    OPEN_DIALOG_COUNT.value -= 1
    expect(desk.offer.visible.value).toBe(true)
  })

  it('merges several tours into one card', async () => {
    desk.tour.registry.push(releaseTour('run', '0.17.0'), releaseTour('share', '0.17.0'))
    await nextTick()
    expect(desk.offer.single.value).toBeNull()
    expect(desk.offer.cardTours.value.map((tour) => tour.id)).toEqual(['run', 'share'])
    expect(desk.offer.version.value).toBe('0.17.0')
  })
})

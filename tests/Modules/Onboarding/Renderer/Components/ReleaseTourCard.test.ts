import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { computed, ref } from 'vue'
import ReleaseTourCard from '../../../../../src/Modules/Onboarding/Renderer/Components/ReleaseTourCard.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { storeOf } from '../onboardingStoreOf'
import type { ReleaseCardView } from '../../../../../src/Modules/Onboarding/Renderer/ReleaseCardView'

beforeEach(() => {
  setActivePinia(createPinia())
})

type Store = ReturnType<typeof storeOf>['tour']
type Mounted = ReturnType<typeof mountComponent<typeof ReleaseTourCard>>

function viewOf(tour: Store, isVisible = true): ReleaseCardView {
  const cardTours = computed(() =>
    (tour.releaseCard ?? []).map((id) => tour.tourOf(id)).filter((card) => card !== null)
  )
  const shown = ref(isVisible)
  return {
    cardTours,
    single: computed(() => (cardTours.value.length === 1 ? (cardTours.value[0] ?? null) : null)),
    version: computed(() => '0.18.0'),
    visible: computed(() => shown.value && cardTours.value.length > 0)
  }
}

function cardOffering(ids: string[], isVisible = true): { mounted: Mounted; tour: Store } {
  const { tour } = storeOf()
  tour.$patch({ releaseCard: ids })
  return { mounted: mountComponent(ReleaseTourCard, { tour, card: viewOf(tour, isVisible) }), tour }
}

const buttonsOf = (mounted: Mounted): HTMLElement[] => mounted.findAll('.release-card button')

describe('ReleaseTourCard', () => {
  it('offers one tour by its name and summary, to show now', () => {
    const { mounted } = cardOffering(['snippets'])
    expect(mounted.find('.rc-kicker').textContent).toContain('0.18.0')
    expect(mounted.find('.rc-title').textContent).toBe('Snippets')
    expect(mounted.find('.rc-body').textContent).toBe('Keep text you reuse, with blanks to fill in')
    expect(
      buttonsOf(mounted)
        .map((button) => button.textContent.trim())
        .at(-1)
    ).toContain('4')
  })

  it('offers several tours by count and names, to see on the Tours page', () => {
    const { mounted } = cardOffering(['snippets', 'diagrams'])
    expect(mounted.find('.rc-title').textContent).toContain('2')
    expect(mounted.find('.rc-body').textContent).toBe('Snippets and Diagrams')
  })

  it('draws nothing while it is not to be seen', () => {
    expect(cardOffering(['snippets'], false).mounted.findAll('.release-card')).toEqual([])
  })

  it('makes the tours known when closed with the cross', async () => {
    const { mounted, tour } = cardOffering(['snippets'])
    mounted.find('.rc-head button').click()
    await mounted.settle()
    expect([tour.releaseCard, tour.known]).toEqual([null, ['snippets']])
    expect(mounted.findAll('.release-card')).toEqual([])
  })

  it('keeps the tours new when put off till later', () => {
    const { mounted, tour } = cardOffering(['snippets'])
    buttonsOf(mounted)[1]?.click()
    expect([tour.releaseCard, tour.known]).toEqual([null, []])
  })

  it('starts the one tour it offers', async () => {
    const { mounted, tour } = cardOffering(['snippets'])
    buttonsOf(mounted)[2]?.click()
    await mounted.settle()
    expect(tour.running?.id).toBe('snippets')
  })

  it('leaves several tours to the Tours page', () => {
    const { mounted, tour } = cardOffering(['snippets', 'diagrams'])
    buttonsOf(mounted)[2]?.click()
    expect([tour.releaseCard, tour.isRunning]).toEqual([null, false])
  })
})

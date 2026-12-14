import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Tour } from '../../../../../src/Modules/Onboarding/Domain/Tour/Tour'
import TourDoneCard from '../../../../../src/Modules/Onboarding/Renderer/Components/TourDoneCard.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { storeOf } from '../onboardingStoreOf'

beforeEach(() => {
  setActivePinia(createPinia())
})

const NEXT_GONE: Tour = {
  id: 'pointing-on',
  introducedIn: '0.16.0',
  labelKey: 'onboarding.tryIt',
  nameKey: 'onboarding.core.name',
  summaryKey: 'onboarding.core.summary',
  hue: 'diff',
  icon: 'diff',
  doneCard: { titleKey: 'onboarding.core.done.title', next: ['snippets', 'retired'] },
  steps: []
}

type Mounted = ReturnType<typeof mountComponent<typeof TourDoneCard>>

function cardFor(tourId: string): Mounted {
  const { tour } = storeOf()
  tour.$patch({ registry: [...tour.registry, NEXT_GONE] })
  return mountComponent(TourDoneCard, { tour, tourId })
}

const nextNames = (mounted: Mounted): string[] =>
  mounted.findAll('.td-next button').map((button) => button.textContent.trim())

describe('TourDoneCard', () => {
  it('closes the core tour with its title, more to read, where to find it, and the tours to try next', () => {
    const mounted = cardFor('core')
    expect(mounted.find('.tour-done').dataset['tourDone']).toBe('core')
    expect(mounted.find('.td-title').textContent).not.toBe('')
    expect(mounted.findAll('.td-body, .td-foot')).toHaveLength(2)
    expect(nextNames(mounted)).toEqual(['Snippets', 'Diagrams'])
  })

  it('shows only what a tour’s card holds', () => {
    const mounted = cardFor('diagrams')
    expect(mounted.findAll('.td-body')).toHaveLength(1)
    expect(mounted.findAll('.td-foot, .td-next')).toEqual([])
  })

  it('offers no next tour that is gone from the registry', () => {
    expect(nextNames(cardFor('pointing-on'))).toEqual(['Snippets'])
  })

  it('draws nothing for a tour with no closing card, or no such tour', () => {
    expect(cardFor('snippets').findAll('.tour-done')).toEqual([])
    expect(cardFor('nope').findAll('.tour-done')).toEqual([])
  })

  it('closes, or starts the tour picked next', () => {
    const mounted = cardFor('core')
    mounted.find('.td-head button').click()
    for (const button of mounted.findAll('.td-next button')) button.click()
    expect(mounted.emissions('close')).toEqual([[]])
    expect(mounted.emissions('start')).toEqual([['snippets'], ['diagrams']])
  })
})

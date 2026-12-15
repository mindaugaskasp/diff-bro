import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { computed, ref } from 'vue'
import DailyTipCard from '../../../../../src/Modules/Onboarding/Renderer/Components/DailyTipCard.vue'
import type { DailyTipView } from '../../../../../src/Modules/Onboarding/Renderer/useDailyTipCard'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { storeOf } from '../onboardingStoreOf'

beforeEach(() => {
  setActivePinia(createPinia())
})

type Store = ReturnType<typeof storeOf>['tour']
type Mounted = ReturnType<typeof mountComponent<typeof DailyTipCard>>

const viewOf = (tour: Store, isVisible: boolean): DailyTipView => ({
  tip: computed(() => tour.tipOf(tour.tipCard)),
  visible: computed(() => isVisible),
  top: ref(64)
})

function cardShowing(tipId: string | null, isVisible = true): { mounted: Mounted; tour: Store } {
  const { tour } = storeOf()
  tour.$patch({ tipCard: tipId })
  const card = viewOf(tour, isVisible)
  const canShow = tipId === 'hash-scope-search'
  return { mounted: mountComponent(DailyTipCard, { tour, card, canShow, keys: ['⌘', 'K'] }), tour }
}

describe('DailyTipCard', () => {
  it('shows the day’s tip under the pane’s top, with Show me where its control can be shown', () => {
    const { mounted } = cardShowing('hash-scope-search')
    const card = mounted.find('.daily-tip')
    expect(card.dataset['dailyTip']).toBe('hash-scope-search')
    expect(card.style.top).toBe('64px')
    expect(mounted.find('.dt-title').textContent).toBe('Type # to search one tag')
    expect(mounted.find('.dt-body kbd').textContent).toBe('#')
    expect(mounted.findAll('.btn-primary')).toHaveLength(1)
  })

  it('offers no Show me where the control cannot be shown, and passes its keys to the copy', () => {
    const { mounted } = cardShowing('quick-look-tools')
    expect(mounted.findAll('.btn-primary')).toEqual([])
    expect(mounted.findAll('.dt-body kbd').map((key) => key.textContent)).toEqual(['⌘', 'K'])
  })

  it('draws nothing with no tip, or while it is not to be seen', () => {
    expect(cardShowing(null).mounted.findAll('.daily-tip')).toEqual([])
    expect(cardShowing('quick-look-tools', false).mounted.findAll('.daily-tip')).toEqual([])
  })

  it('closes', async () => {
    const { mounted, tour } = cardShowing('quick-look-tools')
    mounted.find('.dt-head button').click()
    await mounted.settle()
    expect(tour.tipCard).toBeNull()
    expect(mounted.findAll('.daily-tip')).toEqual([])
  })

  it('turns the tips off', () => {
    const { mounted, tour } = cardShowing('quick-look-tools')
    mounted.find('.dt-off').click()
    expect(tour.tips.on).toBe(false)
  })

  it('takes a tip as known', () => {
    const { mounted, tour } = cardShowing('quick-look-tools')
    mounted.find('.dt-actions .btn-ghost').click()
    expect(tour.tips.known).toEqual(['quick-look-tools'])
  })

  it('shows the tip’s control', () => {
    const { mounted, tour } = cardShowing('hash-scope-search')
    mounted.find('.dt-actions .btn-primary').click()
    expect([tour.tipCard, tour.tipShowMe]).toEqual([null, 'hash-scope-search'])
  })
})

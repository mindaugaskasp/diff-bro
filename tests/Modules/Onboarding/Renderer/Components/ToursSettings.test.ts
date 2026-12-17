import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Tour } from '../../../../../src/Modules/Onboarding/Domain/Tour/Tour'
import ToursSettings from '../../../../../src/Modules/Onboarding/Renderer/Components/ToursSettings.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { storeOf } from '../onboardingStoreOf'

const NOTICE_MS = 2500
const LATER: Tour = {
  id: 'later',
  introducedIn: '0.18.0',
  release: true,
  labelKey: 'onboarding.snippets.label',
  nameKey: 'onboarding.snippets.name',
  summaryKey: 'onboarding.snippets.summary',
  hue: 'snippet',
  icon: 'code',
  steps: []
}

beforeEach(() => {
  setActivePinia(createPinia())
})
afterEach(() => {
  vi.useRealTimers()
})

type Store = ReturnType<typeof storeOf>['tour']

function mountedWith(tour: Store): ReturnType<typeof mountComponent<typeof ToursSettings>> {
  return mountComponent(ToursSettings, { tour })
}

const toggles = (root: HTMLElement): HTMLInputElement[] =>
  [...root.querySelectorAll('.setting-toggle input')].filter(
    (box) => box instanceof HTMLInputElement
  )

describe('ToursSettings', () => {
  it('lists every tour, then the releases’ own, each to take', () => {
    const { tour } = storeOf()
    tour.$patch({ registry: [...tour.registry, LATER] })
    const mounted = mountedWith(tour)
    const rows = mounted.findAll('.tour-row').map((row) => row.dataset['tourRow'])
    expect(rows).toEqual(['core', 'snippets', 'diagrams', 'later'])
    expect(mounted.findAll('h4').map((heading) => heading.textContent)).toEqual([
      'Tours',
      'New in 0.18.0',
      'After an update',
      'Daily tips'
    ])
    expect(mounted.findAll('h5')).toEqual([])
    for (const button of mounted.findAll('.tour-row button')) button.click()
    expect(mounted.emissions('take')).toEqual([['core'], ['snippets'], ['diagrams'], ['later']])
  })

  it('disables every tour while one runs', () => {
    const { tour } = storeOf()
    tour.start('core')
    const buttons = mountedWith(tour).findAll('.tour-row button')
    expect(buttons.every((button) => button.hasAttribute('disabled'))).toBe(true)
  })

  it('switches the offer of new tours and the daily tips', async () => {
    const { tour } = storeOf()
    const mounted = mountedWith(tour)
    const boxes = toggles(mounted.root)
    const states = (): boolean[] => boxes.map((box) => box.checked)
    expect(states()).toEqual([tour.offerTours, tour.tips.on])
    for (const box of boxes) box.click()
    await mounted.settle()
    expect([tour.offerTours, tour.tips.on]).toEqual(states())
    expect(states()).toEqual([false, false])
  })

  it('brings back known tips, says so a while, and is disabled with none known', async () => {
    vi.useFakeTimers()
    const { tour } = storeOf()
    const mounted = mountedWith(tour)
    const bringBack = mounted.find('.ts-bring-back button')
    expect(bringBack.hasAttribute('disabled')).toBe(true)
    tour.$patch({ tips: { ...tour.tips, known: ['snippet-colour'] } })
    await mounted.settle()
    bringBack.click()
    bringBack.click()
    await mounted.settle()
    expect(tour.tips.known).toEqual([])
    expect(mounted.find('.ts-notice').textContent.trim()).toBe('Those tips will show again.')
    vi.advanceTimersByTime(NOTICE_MS)
    await mounted.settle()
    expect(mounted.findAll('.ts-notice')).toEqual([])
  })

  it('leaves no notice timer running once it is gone', () => {
    vi.useFakeTimers()
    const { tour } = storeOf()
    tour.$patch({ tips: { ...tour.tips, known: ['snippet-colour'] } })
    const mounted = mountedWith(tour)
    mounted.find('.ts-bring-back button').click()
    mounted.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

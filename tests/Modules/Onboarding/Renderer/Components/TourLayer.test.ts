import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { type Ref, computed, ref } from 'vue'
import type { ScreenRect } from '../../../../../src/Modules/Onboarding/Domain/CoachMark/ScreenRect'
import type { Ring } from '../../../../../src/Modules/Onboarding/Domain/CoachMark/placeStep'
import TourLayer from '../../../../../src/Modules/Onboarding/Renderer/Components/TourLayer.vue'
import type { CoachMarkView } from '../../../../../src/Modules/Onboarding/Renderer/useCoachMark'
import type { TipRingView } from '../../../../../src/Modules/Onboarding/Renderer/useTipRing'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { storeOf } from '../onboardingStoreOf'
import type { TourStep } from '../../../../../src/Modules/Onboarding/Domain/Tour/TourStep'

beforeEach(() => {
  setActivePinia(createPinia())
})

type Store = ReturnType<typeof storeOf>['tour']
type Mounted = ReturnType<typeof mountComponent<typeof TourLayer>>

const RECT: ScreenRect = { x: 100, y: 200, w: 60, h: 20 }

interface Scene {
  readonly tour: Store
  readonly mounted: Mounted
  readonly placed: Ref<ScreenRect | null>
  readonly ringed: Ref<ScreenRect | null>
  readonly filled: readonly string[]
}

function coachOf(
  tour: Store,
  placed: Ref<ScreenRect | null>,
  rings: readonly Ring[]
): CoachMarkView {
  const step = computed((): TourStep | null => tour.step)
  return {
    step,
    rect: computed(() => placed.value),
    rings: computed(() => rings),
    visible: computed(() => step.value !== null && placed.value !== null),
    remeasure: (): void => undefined
  }
}

function ringOf(tour: Store, ringed: Ref<ScreenRect | null>): TipRingView {
  const tip = computed(() => tour.tipOf(tour.tipShowMe))
  return {
    tip,
    rect: ringed,
    canShow: computed(() => false),
    visible: computed(() => tip.value !== null && ringed.value !== null)
  }
}

function sceneOf(rings: readonly Ring[] = []): Scene {
  const { tour, recorded } = storeOf()
  const placed = ref<ScreenRect | null>(RECT)
  const ringed = ref<ScreenRect | null>(RECT)
  const mounted = mountComponent(TourLayer, {
    tour,
    coach: coachOf(tour, placed, rings),
    ring: ringOf(tour, ringed),
    dailyTip: { tip: computed(() => null), visible: computed(() => false), top: ref(0) },
    releaseCard: {
      cardTours: computed(() => []),
      single: computed(() => null),
      version: computed(() => ''),
      visible: computed(() => false)
    },
    quickLookKeys: ['⌘', 'K'],
    saveKeys: ['⌘', 'S']
  })
  return { tour, mounted, placed, ringed, filled: recorded.filled }
}

const keysShown = (mounted: Mounted): string[] =>
  mounted.findAll('.cm-keys kbd').map((key) => key.textContent)

describe('TourLayer and the running step', () => {
  it('draws nothing of a tour while none runs', () => {
    expect(sceneOf().mounted.findAll('.coach-mark, .target-ring, .tour-done')).toEqual([])
  })

  it('notes the save step with the save keys, ringing its target and what is beside it', async () => {
    const rings: Ring[] = [
      { rect: RECT, zone: false },
      { rect: { ...RECT, x: 300 }, zone: true }
    ]
    const { tour, mounted } = sceneOf(rings)
    tour.$patch({ running: { id: 'core', index: 1, tabId: null } })
    await mounted.settle()
    expect(keysShown(mounted)).toEqual(['⌘', 'S'])
    const drawn = mounted.findAll('.target-ring')
    expect(drawn.map((ring) => ring.classList.contains('zone'))).toEqual([false, true])
  })

  it('notes any other step with the quick look-up keys', async () => {
    const { tour, mounted } = sceneOf()
    tour.$patch({ running: { id: 'core', index: 2, tabId: null } })
    await mounted.settle()
    expect(keysShown(mounted)).toEqual(['⌘', 'K'])
  })

  it('hides the note while its target is off screen', async () => {
    const { tour, mounted, placed } = sceneOf()
    tour.$patch({ running: { id: 'core', index: 1, tabId: null } })
    placed.value = null
    await mounted.settle()
    expect(mounted.findAll('.coach-mark')).toEqual([])
  })

  it('skips the tour, or fills the sample, as the note asks', async () => {
    const { tour, mounted, filled } = sceneOf()
    tour.$patch({ running: { id: 'snippets', index: 1, tabId: 'tab-1' } })
    await mounted.settle()
    mounted.find('.cm-link').click()
    expect(filled).toEqual(['tab-1'])
    mounted.find('.cm-skip').click()
    await mounted.settle()
    expect(tour.isRunning).toBe(false)
    expect(tour.tours['snippets']).toBe('skipped')
  })
})

describe('TourLayer after a tour', () => {
  it('shows the closing card, closes it, and starts the tour picked next', async () => {
    const { tour, mounted } = sceneOf()
    tour.$patch({ doneCard: 'core' })
    await mounted.settle()
    expect(mounted.find('.tour-done').dataset['tourDone']).toBe('core')
    mounted.find('.td-next button').click()
    await mounted.settle()
    expect([tour.running?.id, tour.doneCard]).toEqual(['snippets', null])
    tour.$patch({ doneCard: 'core' })
    await mounted.settle()
    mounted.find('.td-head button').click()
    await mounted.settle()
    expect(mounted.findAll('.tour-done')).toEqual([])
  })
})

describe('TourLayer and a tip’s Show me', () => {
  it('notes the control of the tip being shown', async () => {
    const { tour, mounted } = sceneOf()
    tour.$patch({ tipShowMe: 'snippet-colour' })
    await mounted.settle()
    expect(mounted.find('.tip-note').dataset['tipNote']).toBe('snippet-colour')
  })

  it('notes nothing for a tip with no control to show, or none on screen', async () => {
    const { tour, mounted, ringed } = sceneOf()
    tour.$patch({ tipShowMe: 'quick-look-tools' })
    await mounted.settle()
    expect(mounted.findAll('.tip-note')).toEqual([])
    tour.$patch({ tipShowMe: 'snippet-colour' })
    ringed.value = null
    await mounted.settle()
    expect(mounted.findAll('.tip-note')).toEqual([])
  })
})

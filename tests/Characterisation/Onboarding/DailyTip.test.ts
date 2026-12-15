import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type EffectScope, effectScope, nextTick } from 'vue'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { localDay } from '../../../src/Modules/Onboarding/renderer'
import { OPEN_DIALOG_COUNT } from '../../../src/Shared/Ui/Dialog/openDialogCount'
import {
  type Box,
  type DailyTipView,
  type Measure,
  type TipShowMeView,
  type Tour,
  keptProgress,
  useDailyTip,
  useTipShowMe
} from './composablesSubject'

const EXISTING = { schema: 2, offerTours: true, tours: {}, offer: false, version: '0.16.0' }

interface TipDesk {
  tour: ReturnType<typeof useOnboardingStore>
  tip: DailyTipView
  scope: EffectScope
}

const clock = { day: '2026-11-04' }
const scopes: EffectScope[] = []

const setup = (onboarding: object | null = EXISTING, { isFocused = false } = {}): TipDesk => {
  setActivePinia(createPinia())
  localStorage.clear()
  if (onboarding) localStorage.setItem('diffbro.onboarding', JSON.stringify(onboarding))
  Reflect.set(window, 'api', { appVersion: '0.16.0' })
  vi.spyOn(document, 'hasFocus').mockReturnValue(isFocused)
  const tour = useOnboardingStore()
  tour.init()
  clock.day = '2026-11-04'
  tour.today = (): string => clock.day
  const scope = effectScope()
  scopes.push(scope)
  const tip = scope.run(() => useDailyTip())
  if (!tip) throw new Error('the tip did not mount')
  return { tour, tip, scope }
}

const showMeOn = (desk: TipDesk, measure: Measure): TipShowMeView => {
  const view = desk.scope.run(() => useTipShowMe({ measure }))
  if (!view) throw new Error('Show me did not mount')
  return view
}

const focus = async (): Promise<void> => {
  window.dispatchEvent(new Event('focus'))
  await nextTick()
}

const releaseTour = (id: string, introducedIn: string): Tour => ({
  id,
  introducedIn,
  release: true,
  nameKey: 'onboarding.snippets.name',
  labelKey: 'onboarding.snippets.label',
  summaryKey: 's',
  hue: 'snippet',
  icon: 'code',
  steps: []
})

let desk: TipDesk

beforeEach(() => {
  OPEN_DIALOG_COUNT.value = 0
  desk = setup()
})
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  vi.restoreAllMocks()
  Reflect.deleteProperty(window, 'api')
})

describe('when a tip shows', () => {
  it('shows the first tip on the first focus of a new date', async () => {
    expect(desk.tour.tipCard).toBeNull()
    await focus()
    expect(desk.tour.tipCard).toBe('hash-scope-search')
    expect(desk.tip.visible.value).toBe(true)
  })

  it('shows on launch when the window already has focus', async () => {
    const { tour } = setup(EXISTING, { isFocused: true })
    await nextTick()
    expect(tour.tipCard).toBe('hash-scope-search')
  })

  it('shows when the window becomes visible', async () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await nextTick()
    expect(desk.tour.tipCard).toBe('hash-scope-search')
  })

  it('shows none on a second focus the same day', async () => {
    await focus()
    desk.tour.closeTip()
    await focus()
    expect(desk.tour.tipCard).toBeNull()
  })

  it('shows the next tip the next day', async () => {
    await focus()
    desk.tour.closeTip()
    clock.day = '2026-11-05'
    await focus()
    expect(desk.tour.tipCard).toBe('snippet-colour')
  })

  it('remembers the day across a relaunch', async () => {
    await focus()
    const { tour } = setup(keptProgress())
    await focus()
    expect(tour.tipCard).toBeNull()
  })
})

describe('what it waits for', () => {
  it('waits for a dialog to close', async () => {
    OPEN_DIALOG_COUNT.value += 1
    await focus()
    expect(desk.tour.tipCard).toBeNull()
    OPEN_DIALOG_COUNT.value -= 1
    await nextTick()
    expect(desk.tour.tipCard).toBe('hash-scope-search')
  })

  it('waits for a running tour', async () => {
    desk.tour.start('snippets')
    await focus()
    expect(desk.tour.tipCard).toBeNull()
    desk.tour.skip()
    await nextTick()
    expect(desk.tour.tipCard).toBe('hash-scope-search')
  })

  it('waits for a done card', async () => {
    desk.tour.doneCard = 'core'
    await focus()
    expect(desk.tour.tipCard).toBeNull()
    desk.tour.dismissDone()
    await nextTick()
    expect(desk.tour.tipCard).toBe('hash-scope-search')
  })

  it('lets a pending release card go first, then shows', async () => {
    desk.tour.registry.push(releaseTour('run', '0.16.0'))
    desk.tour.version = '0.15.0'
    await focus()
    expect(desk.tour.tipCard).toBeNull()
    desk.tour.releaseCard = ['run']
    desk.tour.version = '0.16.0'
    await nextTick()
    expect(desk.tour.tipCard).toBeNull()
    desk.tour.laterReleases()
    await nextTick()
    expect(desk.tour.tipCard).toBe('hash-scope-search')
  })

  it('hides under a dialog opened over it, and comes back', async () => {
    await focus()
    OPEN_DIALOG_COUNT.value += 1
    expect(desk.tip.visible.value).toBe(false)
    OPEN_DIALOG_COUNT.value -= 1
    expect(desk.tip.visible.value).toBe(true)
  })

  it('shows nothing on a fresh install’s first day before the core tour ends', async () => {
    const { tour } = setup(null)
    expect(tour.tips.since).toBe(localDay(new Date()))
    clock.day = tour.tips.since ?? ''
    await focus()
    expect(tour.isOffering).toBe(true)
    expect(tour.tipCard).toBeNull()
    tour.skip()
    await nextTick()
    expect(tour.tipCard).toBe('hash-scope-search')
  })

  it('does not wait for the offer once the install day is past', async () => {
    const { tour } = setup(null)
    clock.day = '2026-11-05'
    tour.tips.since = '2026-11-04'
    await focus()
    expect(tour.isOffering).toBe(true)
    expect(tour.tipCard).toBe('hash-scope-search')
  })
})

describe('the card’s actions', () => {
  it('× closes it until tomorrow', async () => {
    await focus()
    desk.tour.closeTip()
    expect(desk.tip.visible.value).toBe(false)
    expect(keptProgress()?.tips).toMatchObject({
      shownOn: '2026-11-04',
      seen: ['hash-scope-search']
    })
  })

  it('Knew this already removes the tip for good', async () => {
    await focus()
    desk.tour.knowTip()
    expect(desk.tour.tipCard).toBeNull()
    expect(keptProgress()?.tips.known).toEqual(['hash-scope-search'])
    expect(desk.tour.tipQueue[0]).toBe('snippet-colour')
  })

  it('Don’t show tips again turns tips off', async () => {
    await focus()
    desk.tour.setShowTips(false)
    expect(desk.tour.tipCard).toBeNull()
    clock.day = '2026-11-05'
    await focus()
    expect(desk.tour.tipCard).toBeNull()
    expect(keptProgress()?.tips.on).toBe(false)
  })

  it('Bring back returns the known tips to the front of the order', async () => {
    await focus()
    desk.tour.knowTip()
    desk.tour.bringBackTips()
    expect(keptProgress()?.tips.known).toEqual([])
    clock.day = '2026-11-05'
    await focus()
    expect(desk.tour.tipCard).toBe('hash-scope-search')
  })

  it('shows nothing once every tip has been seen or known', async () => {
    for (const [index, id] of desk.tour.tipRegistry.map((tip) => tip.id).entries()) {
      clock.day = `2026-12-0${String(index + 1)}`
      await focus()
      expect(desk.tour.tipCard).toBe(id)
      desk.tour.closeTip()
    }
    clock.day = '2026-12-09'
    await focus()
    expect(desk.tour.tipCard).toBeNull()
  })
})

describe('Show me', () => {
  it('opens what the tip needs, rings it, and any click ends it', async () => {
    const box: Box = { x: 10, y: 20, w: 200, h: 30 }
    const measure = vi.fn<Measure>(() => box)
    const showMe = showMeOn(desk, measure)
    const settings = useSettingsStore()
    settings.setSidebarCollapsed(true)
    settings.setSidebarPanel('tools')
    await focus()
    desk.tour.showTip()
    expect(desk.tour.tipCard).toBeNull()
    expect(desk.tour.tipShowMe).toBe('hash-scope-search')
    expect(settings.sidebarCollapsed).toBe(false)
    expect(settings.sidebarPanel).toBe('snippets')
    await nextTick()
    expect(measure).toHaveBeenCalledWith('[data-tour="search"]')
    expect(showMe.rect.value).toEqual(box)
    expect(showMe.visible.value).toBe(true)
    window.dispatchEvent(new Event('pointerdown'))
    await nextTick()
    expect(desk.tour.tipShowMe).toBeNull()
    expect(showMe.visible.value).toBe(false)
  })

  it('is offered only while its control can be shown', async () => {
    const target: { box: Box | null } = { box: null }
    const showMe = showMeOn(desk, () => target.box)
    desk.tour.tipCard = 'mermaid-repair'
    await nextTick()
    expect(showMe.canShow.value).toBe(false)
    target.box = { x: 1, y: 1, w: 20, h: 20 }
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await nextTick()
    expect(showMe.canShow.value).toBe(true)
    desk.tour.tipCard = 'quick-look-tools'
    await nextTick()
    expect(showMe.canShow.value).toBe(false)
  })

  it('is offered on a snippet row only when there is a snippet', async () => {
    const showMe = showMeOn(desk, () => null)
    desk.tour.tipCard = 'snippet-colour'
    await nextTick()
    expect(showMe.canShow.value).toBe(false)
    useSnippetStore().entries.push({ id: 's1', name: 'One', secret: false, tags: [], history: [] })
    expect(showMe.canShow.value).toBe(true)
  })
})

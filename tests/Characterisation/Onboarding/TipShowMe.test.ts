import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type EffectScope, effectScope, nextTick } from 'vue'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { type Box, type Measure, type TipShowMeView, useTipShowMe } from './composablesSubject'

const BOX: Box = { x: 4, y: 8, w: 120, h: 24 }
const SEARCH = '[data-tour="search"]'

const scopes: EffectScope[] = []
const measure = vi.fn<Measure>()

const mount = (): TipShowMeView => {
  const scope = effectScope()
  scopes.push(scope)
  const view = scope.run(() => useTipShowMe({ measure }))
  if (!view) throw new Error('Show me did not mount')
  return view
}

const showing = async (tipId: string): Promise<TipShowMeView> => {
  const view = mount()
  const tour = useOnboardingStore()
  tour.tipCard = tipId
  await nextTick()
  tour.showTip()
  await nextTick()
  return view
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  Reflect.set(window, 'api', { appVersion: '0.16.0' })
  measure.mockReset()
  measure.mockReturnValue(BOX)
  useOnboardingStore().init()
})
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  Reflect.deleteProperty(window, 'api')
})

describe('whether Show me is offered', () => {
  it('is not, and measures nothing, while no tip is on the card', async () => {
    const view = mount()
    await nextTick()
    expect(view.canShow.value).toBe(false)
    expect(view.rect.value).toBeNull()
    expect(measure).not.toHaveBeenCalled()
  })

  it('is, for a tip that opens the search, even while its target is not on screen', async () => {
    measure.mockReturnValue(null)
    const view = mount()
    useOnboardingStore().tipCard = 'hash-scope-search'
    await nextTick()
    expect(view.rect.value).toBeNull()
    expect(view.canShow.value).toBe(true)
  })

  it('follows the target of the tip on the card before Show me is pressed', async () => {
    const view = mount()
    useOnboardingStore().tipCard = 'hash-scope-search'
    await nextTick()
    expect(measure).toHaveBeenCalledWith(SEARCH)
    expect(view.rect.value).toEqual(BOX)
    expect([view.tip.value, view.visible.value]).toEqual([null, false])
  })
})

describe('a tip shown with Show me', () => {
  it('rings its target, and is the tip it shows', async () => {
    const view = await showing('hash-scope-search')
    expect(view.tip.value?.id).toBe('hash-scope-search')
    expect(view.rect.value).toEqual(BOX)
    expect(view.visible.value).toBe(true)
  })

  it('is not drawn while its target is off screen', async () => {
    measure.mockReturnValue(null)
    const view = await showing('hash-scope-search')
    expect(view.tip.value?.id).toBe('hash-scope-search')
    expect(view.visible.value).toBe(false)
  })

  it('ends on the next press anywhere, caught before the page sees it', async () => {
    const view = await showing('hash-scope-search')
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(useOnboardingStore().tipShowMe).toBeNull()
    expect([view.tip.value, view.rect.value, view.visible.value]).toEqual([null, null, false])
  })

  it('leaves the card alone on a press while nothing is shown', async () => {
    mount()
    const tour = useOnboardingStore()
    tour.tipCard = 'hash-scope-search'
    await nextTick()
    window.dispatchEvent(new Event('pointerdown'))
    await nextTick()
    expect([tour.tipCard, tour.tipShowMe]).toEqual(['hash-scope-search', null])
  })
})

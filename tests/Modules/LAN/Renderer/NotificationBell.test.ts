import { describe, expect, it, vi } from 'vitest'
import NotificationBell from '../../../../src/Modules/LAN/Renderer/NotificationBell.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, iconShapes, lanWorld, offerOf, shapesIn } from './lanStoreFake'

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof NotificationBell>>

function shown(prepare: (world: LanWorld) => void): Shown {
  const world = lanWorld()
  prepare(world)
  const { store, pinia } = world
  return { ...world, ...mountComponent(NotificationBell, { store }, { pinia }) }
}

const live = { id: 'request-1', role: 'holder', stage: 'show-code', fp: ANA_FP, name: 'Ana' }
const BELL = '[data-testid="lan-bell"]'

describe('NotificationBell', () => {
  it('is hidden while nothing waits and nothing is silenced', () => {
    const mounted = shown(() => undefined)
    expect(mounted.findAll(BELL)).toEqual([])
  })

  it('counts what waits, live requests and items alike', () => {
    const mounted = shown(({ store }) => {
      Object.assign(store, {
        offers: [offerOf()],
        requests: [live, { ...live, id: 'request-2', stage: 'expired' }]
      })
    })
    expect(mounted.find(`${BELL} .badge`).textContent).toBe('2')
    expect(mounted.find(BELL).getAttribute('aria-label')).toBe('Notifications, 2 waiting')
    expect(shapesIn(mounted.find(BELL))).toBe(iconShapes('bell'))
  })

  it('shows a silenced bell with no count', () => {
    const mounted = shown(({ store }) => {
      Object.assign(store, { silencedUntil: Date.now() + 60_000 })
    })
    expect(mounted.findAll(`${BELL} .badge`)).toEqual([])
    expect(shapesIn(mounted.find(BELL))).toBe(iconShapes('bell-off'))
  })

  it('opens the list under itself, kept inside the window, and closes on a press outside', async () => {
    const mounted = shown(({ store }) => {
      Object.assign(store, { offers: [offerOf()] })
    })
    vi.spyOn(mounted.find(BELL), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(1000, 10, 26, 26)
    )
    mounted.find(BELL).click()
    await mounted.settle()
    expect(mounted.find(BELL).getAttribute('aria-expanded')).toBe('true')
    const panel = mounted.find('.notifications')
    expect([panel.style.right, panel.style.top]).toEqual(['8px', '42px'])
    mounted.find('.ctx-backdrop').dispatchEvent(new Event('pointerdown'))
    await mounted.settle()
    expect(mounted.store.isBellOpen).toBe(false)
    expect(mounted.findAll('.notifications')).toEqual([])
  })

  it('places the list nowhere while it is open with no bell to hang from', () => {
    const mounted = shown(({ store }) => {
      Object.assign(store, { isBellOpen: true })
    })
    expect(mounted.findAll('.notifications')).toEqual([])
  })
})

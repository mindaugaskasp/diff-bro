import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NotificationList from '../../../../src/Modules/LAN/Renderer/NotificationList.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, lanWorld, offerOf } from './lanStoreFake'

const NOW = 1_700_000_000_000

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof NotificationList>>

function shown(prepare: (world: LanWorld) => void = (): void => undefined): Shown {
  const world = lanWorld()
  prepare(world)
  const { store, pinia } = world
  return { ...world, ...mountComponent(NotificationList, { store }, { pinia }) }
}

const metaOf = (mounted: Shown): string | undefined =>
  mounted.findAll('.head .meta')[0]?.textContent.trim()

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('NotificationList', () => {
  it('says nothing waits, with no count', () => {
    const mounted = shown()
    expect(mounted.find('.empty').textContent).toBe('Nothing waiting')
    expect(metaOf(mounted)).toBeUndefined()
    expect(mounted.findAll('[data-testid="lan-card"]')).toEqual([])
  })

  it('counts what waits, and lists requests before items', () => {
    const mounted = shown(({ store }) => {
      Object.assign(store, {
        offers: [offerOf(), offerOf({ id: 'offer-2', name: 'Second' })],
        requests: [{ role: 'holder', stage: 'expired', fp: ANA_FP, name: 'Ana' }]
      })
    })
    expect(metaOf(mounted)).toBe('2 waiting')
    expect(mounted.findAll('.empty')).toEqual([])
    const bodies = mounted.findAll('[data-testid="lan-card"] .body').map((body) => body.textContent)
    expect(bodies).toEqual(['Ask them to try again', 'Before/after', 'Second'])
  })

  it('says until when it is silenced, though nothing waits', () => {
    const mounted = shown(({ store }) => {
      Object.assign(store, { silencedUntil: NOW + 60_000 })
    })
    expect(metaOf(mounted)).toMatch(/^Silenced until /)
    expect(mounted.find('.empty').textContent).toBe('Nothing waiting')
  })

  it('says popups are off when they are', () => {
    const mounted = shown(({ store }) => {
      Object.assign(store, { hasPopups: false, offers: [offerOf()] })
    })
    expect(metaOf(mounted)).toBe('Popups off')
  })

  it('keeps a press inside it from reaching what is behind it', () => {
    const mounted = shown()
    const behind = vi.fn<() => void>()
    mounted.root.addEventListener('pointerdown', behind)
    mounted.find('.notifications').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(behind).not.toHaveBeenCalled()
  })
})

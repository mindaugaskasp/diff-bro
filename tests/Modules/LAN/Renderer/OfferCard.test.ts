import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Offer } from '../../../../src/Modules/LAN/Renderer/LanStore'
import OfferCard from '../../../../src/Modules/LAN/Renderer/OfferCard.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type LanWorld, iconShapes, lanWorld, offerOf, shapesIn } from './lanStoreFake'

const NOW = 1_700_000_000_000

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof OfferCard>>

function shown(offer: Offer): Shown {
  const world = lanWorld()
  world.store.offers = [offer]
  const { store, pinia } = world
  return { ...world, ...mountComponent(OfferCard, { store, offer }, { pinia }) }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('OfferCard', () => {
  it('names a shared diff, who sent it and how long ago', () => {
    const mounted = shown(offerOf({ receivedAt: NOW - 3 * 60_000 }))
    expect(mounted.find('.name').textContent.trim()).toBe('Ana shared a diff')
    expect(mounted.find('.time').textContent).toBe('3 min')
    expect(mounted.find('.body').textContent).toBe('Before/after')
    expect(shapesIn(mounted.find('.glyph-well'))).toBe(iconShapes('diff'))
  })

  it('names a shared snippet that just arrived', () => {
    const mounted = shown(offerOf({ kind: 'snippet', receivedAt: NOW }))
    expect(mounted.find('.name').textContent.trim()).toBe('Ana shared a snippet')
    expect(mounted.find('.time').textContent).toBe('just now')
    expect(shapesIn(mounted.find('.glyph-well'))).toBe(iconShapes('code'))
  })

  it('declines or opens what was sent', async () => {
    const mounted = shown(offerOf())
    const [decline, open] = mounted.findAll('.actions button')
    decline?.click()
    open?.click()
    await mounted.settle()
    expect(mounted.main.asked.slice(0, 2)).toEqual([
      ['lan:declineItem', { id: 'offer-1' }],
      ['lan:openItem', { id: 'offer-1' }]
    ])
  })
})

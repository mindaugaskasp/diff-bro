import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Offer } from '../../../../src/Modules/LAN/Renderer/LanStore'
import OfferDialog from '../../../../src/Modules/LAN/Renderer/OfferDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type LanWorld, iconShapes, lanWorld, offerOf, shapesIn } from './lanStoreFake'

const NOW = 1_700_000_000_000
const DAY_MS = 86_400_000

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof OfferDialog>>

function shown(offer: Offer, queue: string[] = [offer.id]): Shown {
  const world = lanWorld()
  world.store.offers = [offer]
  world.store.offerQueue = queue
  const { store, pinia } = world
  return { ...world, ...mountComponent(OfferDialog, { store, offer }, { pinia }) }
}

const pressEscape = (): void => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('OfferDialog', () => {
  it('names a shared diff, and how many days it keeps', () => {
    const mounted = shown(offerOf({ expiresAt: NOW + 3 * DAY_MS }))
    expect(mounted.find('.dialog h3').textContent).toBe('Ana shared a diff')
    expect(mounted.find('.offer-name').textContent).toBe('Before/after')
    expect(mounted.find('.offer-meta').textContent).toBe('deletes itself in 3 days')
    expect(shapesIn(mounted.find('.offer .glyph-well'))).toBe(iconShapes('diff'))
    expect(mounted.findAll('.count-pill')).toEqual([])
  })

  it('names a shared snippet, and counts the popups queued behind it', () => {
    const mounted = shown(offerOf({ kind: 'snippet' }), ['offer-1', 'offer-2', 'offer-3'])
    expect(mounted.find('.dialog h3').textContent).toBe('Ana shared a snippet')
    expect(shapesIn(mounted.find('.offer .glyph-well'))).toBe(iconShapes('code'))
    expect(mounted.find('.count-pill').textContent.trim()).toBe('1 of 3')
  })

  it.each([
    ['Decline', '.btn-ghost', 'lan:declineItem'],
    ['Open', '.btn-primary', 'lan:openItem']
  ])('%s answers what was sent', async (_name, selector, channel) => {
    const mounted = shown(offerOf())
    mounted.find(selector).click()
    await mounted.settle()
    expect(mounted.main.asked[0]).toEqual([channel, { id: 'offer-1' }])
  })

  it('goes on Escape or its close button, declining nothing', () => {
    const mounted = shown(offerOf())
    pressEscape()
    expect(mounted.store.offerQueue).toEqual([])
    mounted.store.offerQueue = ['offer-1']
    mounted.find('.dialog-close').click()
    expect(mounted.store.offerQueue).toEqual([])
    expect(mounted.main.asked).toEqual([])
  })

  it('leaves Escape to the silence menu while it is open', async () => {
    const mounted = shown(offerOf())
    mounted.find('button[aria-haspopup="menu"]').click()
    await mounted.settle()
    pressEscape()
    expect(mounted.store.offerQueue).toEqual(['offer-1'])
  })
})

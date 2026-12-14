import { describe, expect, it } from 'vitest'
import { lanWorld, offerOf } from './lanStoreFake'

describe('offerActions', () => {
  it('shows nothing waiting, and pops nothing up, when main cannot list what waits', async () => {
    const { main, store } = lanWorld()
    main.offers = [offerOf()]
    await store.offerArrived(offerOf())
    expect(store.currentOffer()?.id).toBe('offer-1')
    main.refusals.set('lan:items', 'internal-error')
    await store.loadOffers()
    expect(store.offers).toEqual([])
    expect(store.currentOffer()).toBeNull()
  })
})

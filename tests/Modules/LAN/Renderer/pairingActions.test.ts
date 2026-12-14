import { describe, expect, it } from 'vitest'
import { askedNames, lanWorld } from './lanStoreFake'

const ANA_FP = 'aa'.repeat(16)
const starting = { role: 'adder', stage: 'connecting', fp: ANA_FP, name: 'Ana' }

describe('pairingActions for a request main has not numbered yet', () => {
  it('declines it under the bell without asking main to cancel anything', () => {
    const { main, store } = lanWorld()
    store.requests = [starting]
    store.declineRequest(starting)
    expect(store.requests).toEqual([])
    expect(main.asked).toEqual([])
  })

  it('closes it on a decline, and asks main nothing', () => {
    const { main, store } = lanWorld()
    store.pairing = starting
    store.confirmAdd(false)
    expect(store.pairing).toBeNull()
    expect(main.asked).toEqual([])
  })

  it('retries nothing when nothing is on screen', async () => {
    const { main, store } = lanWorld()
    await store.retryPairing()
    expect(store.pairing).toBeNull()
    expect(askedNames(main)).toEqual([])
  })
})

import { describe, expect, it, vi } from 'vitest'
import { lanWorld } from './lanStoreFake'

const ANA = { fp: 'aa'.repeat(16), name: 'Ana' }

describe('bellActions', () => {
  it('shows the bell while silenced, though nothing waits', async () => {
    const { main, store } = lanWorld()
    expect(store.isBellShown()).toBe(false)
    Object.assign(main.state, { silencedUntil: Date.now() + 60_000 })
    await store.init()
    expect(store.isBellShown()).toBe(true)
  })

  it('asks before it stops sharing, and forgets the question when cancelled', () => {
    const { store } = lanWorld()
    store.askToStop(ANA)
    expect(store.confirmStop).toEqual(ANA)
    store.cancelStop()
    expect(store.confirmStop).toBeNull()
  })

  it('stops showing that someone stopped sharing once it is dismissed', async () => {
    const { main, store } = lanWorld()
    await store.init()
    main.told.revoked(ANA)
    expect(store.revokedBy).toEqual(ANA)
    store.dismissRevoked()
    expect(store.revokedBy).toBeNull()
  })

  it('says nothing when main refuses to stop sharing', async () => {
    const { main, desk, store } = lanWorld()
    main.refusals.set('lan:stopSharing', 'unknown-recipient')
    store.askToStop(ANA)
    await store.stopSharing(ANA)
    expect(store.confirmStop).toBeNull()
    await vi.waitFor(() => {
      expect(desk.notices).toEqual([])
    })
  })
})

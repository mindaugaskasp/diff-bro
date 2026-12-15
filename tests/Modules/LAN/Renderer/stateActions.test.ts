import { describe, expect, it } from 'vitest'
import { askedNames, lanWorld } from './lanStoreFake'

describe('stateActions when main refuses', () => {
  it('stays unloaded when the state cannot be read', async () => {
    const { main, store } = lanWorld()
    main.refusals.set('lan:state', 'internal-error')
    await store.init()
    expect(store.isLoaded).toBe(false)
    expect(store.name).toBe('')
    expect(askedNames(main)).toEqual(['lan:state', 'lan:items'])
  })

  it('keeps what it showed when a change or a silence is refused', async () => {
    const { main, desk, store } = lanWorld()
    await store.init()
    main.refusals.set('lan:update', 'internal-error')
    main.refusals.set('lan:silence', 'internal-error')
    await store.update({ name: 'Renamed' })
    await store.silence(60)
    expect(store.name).toBe('My Mac')
    expect(store.silencedUntil).toBe(0)
    expect(desk.notices).toEqual(['Popups silenced for 1 hour'])
  })
})

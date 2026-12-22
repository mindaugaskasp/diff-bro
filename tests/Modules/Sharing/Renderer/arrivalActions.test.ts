import { describe, expect, it } from 'vitest'
import { openFlowWorld } from './flowWorld'

describe('a diff that arrives', () => {
  it('is opened on an empty desk once the vault keeps it', async () => {
    const world = openFlowWorld()
    world.arrival = { kind: 'arrived', id: 'd1', name: 'Notes', from: 'Ana' }
    await world.store.importShared()
    expect(world.asked).toEqual([
      ['load', 'd1'],
      ['restore', { id: 'd1' }, 'd1']
    ])
  })

  it('opens nothing when the vault could not keep it, and still says it came', async () => {
    const world = openFlowWorld()
    world.arrival = { kind: 'arrived', id: null, name: 'Notes', from: 'Ana' }
    await world.store.importShared()
    await world.store.receiveDroppedDiff('/drop/notes.diffbro')
    expect(world.asked).toEqual([])
    expect(world.notices).toHaveLength(2)
    expect(world.notices.every((notice) => notice.includes('Notes'))).toBe(true)
  })
})

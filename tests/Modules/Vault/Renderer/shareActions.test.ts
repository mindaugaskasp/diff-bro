import { describe, expect, it } from 'vitest'
import { openVaultWorld } from './vaultWorld'

const DRAFT = { name: 'draft', ttlHours: null, snapshot: { left: 'a', right: 'b' } }

describe('the local twin of a shared draft', () => {
  it('is saved untagged when the draft names no tags, and records who it was sealed for', async () => {
    const world = openVaultWorld()
    const id = await world.store.saveShareTwin(DRAFT, ['fp-ana'])
    const [twin] = world.store.entries
    expect(twin?.id).toBe(id)
    expect(twin?.tags).toEqual([])
    expect(world.registered).toEqual([[]])
    expect(twin?.sharedTo.map((record) => record.fp)).toEqual(['fp-ana'])
  })

  it('is saved under the draft own tags', async () => {
    const world = openVaultWorld()
    await world.store.saveShareTwin({ ...DRAFT, tags: ['work'] }, ['fp-ana'])
    expect(world.store.entries.map((diff) => diff.tags)).toEqual([['work']])
  })
})

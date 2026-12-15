import { describe, expect, it } from 'vitest'
import { openVaultWorld } from './vaultWorld'

// The bundle crosses IPC by structured clone, which refuses a reactive array.
describe('the full bundle', () => {
  it('survives a structured clone when a kept diff carries tags', async () => {
    const world = openVaultWorld()
    await world.store.save('Diff', null, { mode: 'paste' }, ['work'])
    const bundle = await world.store.fullBundle()
    expect(structuredClone(bundle)).toEqual({
      diffs: [{ name: 'Diff', payload: { mode: 'paste' }, tags: ['work'] }]
    })
  })

  it('leaves a timed diff out', async () => {
    const world = openVaultWorld()
    await world.store.save('Kept', null, { mode: 'paste' })
    await world.store.save('Timed', 1, { mode: 'paste' })
    const { diffs } = await world.store.fullBundle()
    expect(diffs.map((diff) => diff.name)).toEqual(['Kept'])
  })

  it('restores what it carried, and skips a diff with no payload', async () => {
    const world = openVaultWorld()
    await world.store.restoreBundle({
      diffs: [
        { name: 'Back', payload: { mode: 'paste' }, tags: ['work', 7] },
        { name: 'Hollow', payload: null }
      ]
    })
    expect(world.store.entries.map(({ name, tags }) => ({ name, tags }))).toEqual([
      { name: 'Back', tags: ['work'] }
    ])
  })
})

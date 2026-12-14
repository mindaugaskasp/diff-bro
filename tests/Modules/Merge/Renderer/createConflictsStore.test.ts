import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createConflictsStore } from '../../../../src/Modules/Merge/Renderer/createConflictsStore'
import { clientOver, newMain, row } from './mergeScene'

describe('createConflictsStore', () => {
  it('answers one row at a time', async () => {
    setActivePinia(createPinia())
    const main = newMain()
    const conflicts = createConflictsStore({ client: clientOver(main) })()
    conflicts.begin({ conflicts: [row('a.txt'), row('b.txt')], at: 0 })
    const first = conflicts.take(0, 'ours')
    await conflicts.take(1, 'theirs')
    await first
    expect(main.asked).toEqual(['take 0 ours', 'rows'])
    expect(conflicts.isBusy).toBe(false)
  })
})

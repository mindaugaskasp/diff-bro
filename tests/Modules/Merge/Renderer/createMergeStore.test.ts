import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createMergeStore } from '../../../../src/Modules/Merge/Renderer/createMergeStore'
import { SHOWN, clientOver, newMain } from './mergeScene'

describe('createMergeStore', () => {
  it('sends nothing to be written while a region is still open', async () => {
    setActivePinia(createPinia())
    const main = newMain()
    const merge = createMergeStore({ client: clientOver(main) })()
    merge.begin(SHOWN)
    await merge.save()
    expect(main.asked).toEqual([])
    expect([merge.isSaved, merge.isOpen]).toEqual([false, true])
  })
})

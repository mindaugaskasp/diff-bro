import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useMergeStore } from '../../../../src/App/RendererProcess/Merge/useMergeStore'
import { recordingApi } from '../recordingApi'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('useMergeStore', () => {
  it('writes the merged text through main', async () => {
    const api = recordingApi({ saveMerge: async () => Promise.resolve({ ok: true, value: {} }) })
    const merge = useMergeStore()
    merge.setMerged('resolved\n')
    await merge.save()
    expect(api.callsTo('saveMerge')).toEqual([[{ text: 'resolved\n' }]])
    expect(merge.isSaved).toBe(true)
  })

  it('tells main the merge was abandoned when it closes unsaved', async () => {
    const api = recordingApi()
    await useMergeStore().close()
    expect(api.callsTo('cancelMerge')).toEqual([[{}]])
  })
})

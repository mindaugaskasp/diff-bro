import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useConflictsStore } from '../../../../src/App/RendererProcess/Merge/useConflictsStore'
import { recordingApi } from '../recordingApi'

const ROW = { index: 0, name: 'a.txt', state: 'open' }

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('useConflictsStore', () => {
  it('walks the conflicted files through main', async () => {
    const api = recordingApi({
      conflictRows: async () => Promise.resolve({ ok: true, value: [ROW] }),
      takeConflictSide: async () => Promise.resolve({ ok: true, value: { isCurrent: true } })
    })
    const conflicts = useConflictsStore()
    await conflicts.take(0, 'ours')
    await conflicts.openRow(0)
    await conflicts.end()
    expect(api.calls.map((call) => [call.channel, call.given[0]])).toEqual([
      ['takeConflictSide', { index: 0, side: 'ours' }],
      ['conflictRows', {}],
      ['openConflict', { index: 0 }],
      ['endMergeWalk', {}]
    ])
    expect(conflicts.error).toBe('blocked')
  })
})

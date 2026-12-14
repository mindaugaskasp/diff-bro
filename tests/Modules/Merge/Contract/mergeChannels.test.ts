import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { MERGE_CHANNELS } from '../../../../src/Modules/Merge/Contract/mergeChannels'
import { startMerge } from '../../../../src/Modules/Merge/Infrastructure/startMerge'

describe('MERGE_CHANNELS', () => {
  it('lists every channel main answers for the module, each once', () => {
    const { routes } = startMerge({
      installing: () => ({ home: tmpdir(), platform: 'linux', executable: '', entry: null }),
      isRegisterConfirmed: () => Promise.resolve(false),
      leftoversFolder: () => tmpdir()
    })
    const listed = MERGE_CHANNELS.map(({ name }) => name)
    expect(listed.toSorted()).toEqual(routes.map(({ channel }) => channel.name).toSorted())
    expect(new Set(listed).size).toBe(listed.length)
  })
})

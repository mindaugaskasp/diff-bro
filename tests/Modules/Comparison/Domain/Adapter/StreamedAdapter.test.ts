import { describe, expect, it } from 'vitest'
import { StreamedAdapter } from '../../../../../src/Modules/Comparison/Domain/Adapter/StreamedAdapter'

const adapter = new StreamedAdapter()

describe('the streamed adapter', () => {
  it('claims only what main marked as streamed', () => {
    expect(adapter.id).toBe('streamed')
    expect(adapter.isMatch({ kind: 'streamed' })).toBe(true)
    expect(
      [{ kind: 'spreadsheet' }, { content: 'x' }, null, undefined].map((file) =>
        adapter.isMatch(file)
      )
    ).toEqual([false, false, false, false])
  })

  it('carries where the file is and how large, and no text', () => {
    expect(adapter.comparableOf({ path: '/big', name: 'big', size: 9 })).toEqual({
      kind: 'streamed',
      path: '/big',
      name: 'big',
      size: 9
    })
    expect(adapter.comparableOf({ path: '/big', name: 'big' })).toMatchObject({ size: 0 })
  })

  it('never reads as changed', () => {
    expect(adapter.isSameContent()).toBe(true)
  })
})

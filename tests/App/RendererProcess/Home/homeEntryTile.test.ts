import { describe, expect, it } from 'vitest'
import { homeEntryTile } from '../../../../src/App/RendererProcess/Home/homeEntryTile'

describe('a snippet on Home', () => {
  it('takes its icon from the language picked', () => {
    expect(
      homeEntryTile('snippet', { id: 's1', name: 'q', language: 'sql', tags: ['db'] })
    ).toEqual({
      kind: 'snippet',
      id: 's1',
      name: 'q',
      hue: 'snippet',
      icon: 'database',
      tags: ['db']
    })
  })

  it('takes it from what was detected when the language is auto', () => {
    expect(homeEntryTile('snippet', { name: 'c', language: 'auto', detected: 'json' }).icon).toBe(
      'braces'
    )
  })
})

describe('a diff on Home', () => {
  it('takes its icon from its format', () => {
    expect(homeEntryTile('received', { id: 'd1', name: 'a', format: 'csv' })).toEqual({
      kind: 'received',
      id: 'd1',
      name: 'a',
      hue: 'received',
      icon: 'table',
      tags: []
    })
  })

  it('is plain text with no format, no id and no tags', () => {
    expect(homeEntryTile('diff', { name: 'b', format: null })).toEqual({
      kind: 'diff',
      id: '',
      name: 'b',
      hue: 'diff',
      icon: 'file-text',
      tags: []
    })
  })
})

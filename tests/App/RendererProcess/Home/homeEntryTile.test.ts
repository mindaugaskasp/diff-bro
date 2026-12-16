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
      formatKey: 'language.sql',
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
      formatKey: 'rowKind.csv',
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
      formatKey: 'language.plaintext',
      tags: []
    })
  })
})

describe('the tags a Home row shows', () => {
  it('leaves out a snippet’s own format tag, as the panel does', () => {
    expect(
      homeEntryTile('snippet', { name: 'q', language: 'sql', tags: ['sql', 'db'] }).tags
    ).toEqual(['db'])
  })

  it('leaves out the tag that only says a diff was imported', () => {
    expect(homeEntryTile('received', { name: 'r', tags: ['imported', 'infra'] }).tags).toEqual([
      'infra'
    ])
  })
})

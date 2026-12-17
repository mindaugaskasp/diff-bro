import { describe, expect, it } from 'vitest'
import { homeEntryTile } from '../../../../src/App/RendererProcess/Home/homeEntryTile'

describe('a snippet on Home', () => {
  it('takes its icon from the language picked, and its time from its last edit', () => {
    expect(
      homeEntryTile('snippet', {
        id: 's1',
        name: 'q',
        language: 'sql',
        tags: ['db'],
        createdAt: 5,
        updatedAt: 9
      })
    ).toEqual({
      kind: 'snippet',
      id: 's1',
      name: 'q',
      hue: 'snippet',
      icon: 'database',
      kindKey: 'homePanel.kind.snippet',
      formatKey: 'language.sql',
      tags: ['db'],
      at: 9
    })
  })

  it('takes it from what was detected when the language is auto', () => {
    expect(homeEntryTile('snippet', { name: 'c', language: 'auto', detected: 'json' }).icon).toBe(
      'braces'
    )
  })
})

describe('a diff on Home', () => {
  it('takes its icon from its format, and its time from when it was saved', () => {
    expect(homeEntryTile('received', { id: 'd1', name: 'a', format: 'csv', createdAt: 5 })).toEqual(
      {
        kind: 'received',
        id: 'd1',
        name: 'a',
        hue: 'received',
        icon: 'table',
        kindKey: 'homePanel.kind.received',
        formatKey: 'rowKind.csv',
        tags: [],
        at: 5
      }
    )
  })

  it('is plain text with no format, no id, no tags and no time', () => {
    expect(homeEntryTile('diff', { name: 'b', format: null })).toEqual({
      kind: 'diff',
      id: '',
      name: 'b',
      hue: 'diff',
      icon: 'file-text',
      kindKey: 'homePanel.kind.diff',
      formatKey: 'language.plaintext',
      tags: [],
      at: 0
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

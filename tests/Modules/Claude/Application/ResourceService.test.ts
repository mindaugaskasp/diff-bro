import { describe, expect, it } from 'vitest'
import { LibraryService } from '../../../../src/Modules/Claude/Application/LibraryService'
import { ResourceService } from '../../../../src/Modules/Claude/Application/ResourceService'
import { askingWith, differ, grantWith, libraryOf } from '../fakes'

const PASTED = JSON.stringify({
  mode: 'paste',
  pasteLeft: 'a',
  pasteRight: 'b',
  pasteLeftName: 'old'
})
const LONG = JSON.stringify({ mode: 'paste', pasteLeft: 'too long', pasteRight: 'b' })
const library = new LibraryService(
  libraryOf(
    [{ id: 's 1', name: 'Prod schema', language: 'sql', createdAt: 1, sealed: 'select 1' }],
    [
      { id: 'd1', name: 'Mine', expiresAt: null, from: null, createdAt: 1, sealed: PASTED },
      { id: 'd2', name: 'Long', expiresAt: null, from: null, createdAt: 1, sealed: LONG }
    ]
  )
)
const resources = new ResourceService(library, differ)
const BOTH = askingWith(grantWith('snippets', 'diffs'))

describe('ResourceService', () => {
  it('offers only what the scopes allow', () => {
    expect(resources.resourcesFor(BOTH)).toEqual([
      { uri: 'diffbro://snippet/s 1', name: 'Prod schema', mimeType: 'text/plain' },
      { uri: 'diffbro://diff/d1', name: 'Mine', mimeType: 'text/x-diff' },
      { uri: 'diffbro://diff/d2', name: 'Long', mimeType: 'text/x-diff' }
    ])
    expect(resources.resourcesFor(askingWith(grantWith('diffs')))).toHaveLength(2)
    expect(resources.resourcesFor(askingWith(grantWith('compare')))).toEqual([])
  })

  it('reads a snippet as its text and a diff as its unified diff', () => {
    expect(resources.read('diffbro://snippet/s%201', BOTH)).toEqual({
      contents: [{ uri: 'diffbro://snippet/s%201', text: 'select 1' }],
      touched: 'Prod schema'
    })
    expect(resources.read('diffbro://diff/d1', BOTH)).toEqual({
      contents: [{ uri: 'diffbro://diff/d1', text: 'old:a>b' }],
      touched: 'Mine'
    })
  })

  it.each([
    ['https://snippet/s1'],
    ['diffbro://secret/s1'],
    ['diffbro://snippet/'],
    ['diffbro://snippet/a/b'],
    ['diffbro://snippet/s1?x=1'],
    [`diffbro://snippet/${'x'.repeat(101)}`],
    ['diffbro://snippet/nope'],
    ['diffbro://diff/d2']
  ])('reads nothing at %s', (uri) => {
    expect(resources.read(uri, BOTH)).toEqual({ contents: null, touched: null })
  })

  it('reads nothing while the scope is off', () => {
    expect(
      resources.read('diffbro://snippet/s%201', askingWith(grantWith('diffs'))).contents
    ).toBeNull()
    expect(
      resources.read('diffbro://diff/d1', askingWith(grantWith('snippets'))).contents
    ).toBeNull()
  })
})

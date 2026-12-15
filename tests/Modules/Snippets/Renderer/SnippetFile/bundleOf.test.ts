import { describe, expect, it } from 'vitest'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

describe('the bundle of a library holding a row a file kept without an id', () => {
  it('carries the rows that open and leaves that one out', async () => {
    const { store } = openLibraryWorld({
      entries: [
        keptSnippet({ name: 'Lost', ['data']: 'lost-box' }),
        keptSnippet({ id: 'kept', name: 'Kept', ['data']: 'kept-box' })
      ],
      texts: { ['lost-box']: 'lost text', ['kept-box']: 'kept text' }
    })
    const bundle = await store.fullBundle()
    expect(bundle.snippets.map((snippet) => snippet.content)).toEqual(['kept text'])
  })
})

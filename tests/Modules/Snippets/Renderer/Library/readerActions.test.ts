import { describe, expect, it } from 'vitest'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

describe('the rows a file kept without when they were made', () => {
  it('follow every dated row, in the order the file kept them', () => {
    const { store } = openLibraryWorld({
      entries: [
        keptSnippet({ id: 'undated-1', name: 'One' }),
        keptSnippet({ id: 'dated', name: 'Dated', createdAt: 10 }),
        keptSnippet({ id: 'undated-2', name: 'Two' })
      ]
    })
    expect(store.others().map((row) => row.id)).toEqual(['dated', 'undated-1', 'undated-2'])
  })
})

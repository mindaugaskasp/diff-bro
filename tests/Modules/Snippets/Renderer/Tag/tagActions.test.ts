import { describe, expect, it } from 'vitest'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

describe('renaming a tag', () => {
  it('leaves the snippets that do not carry it as they were', () => {
    const { store } = openLibraryWorld({
      tags: { ops: { color: '#e9687e', rank: 1 }, sql: { color: '#c18f00', rank: 2 } },
      entries: [
        keptSnippet({ id: 'deploy', name: 'Deploy', tags: ['ops', 'sql'] }),
        keptSnippet({ id: 'query', name: 'Query', tags: ['sql'] })
      ]
    })
    store.renameTag('ops', 'infra')
    expect(store.entries.map((entry) => entry.tags)).toEqual([['sql', 'infra'], ['sql']])
  })
})

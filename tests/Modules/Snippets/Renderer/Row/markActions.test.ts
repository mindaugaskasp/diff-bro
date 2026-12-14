import { describe, expect, it } from 'vitest'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

describe('a row colour asked for that changes nothing', () => {
  it('writes nothing when the colour is the one the row has', () => {
    const world = openLibraryWorld({
      entries: [keptSnippet({ id: 'marked', name: 'Marked', color: 'rose' })]
    })
    world.store.setSnippetColor('marked', 'rose')
    expect(world.persistCount()).toBe(0)
    expect(world.store.entries[0]?.color).toBe('rose')
  })

  it('writes nothing when a row with no colour is cleared', () => {
    const world = openLibraryWorld({ entries: [keptSnippet({ id: 'plain', name: 'Plain' })] })
    world.store.setSnippetColor('plain', null)
    expect(world.persistCount()).toBe(0)
  })

  it('writes the change of colour', () => {
    const world = openLibraryWorld({
      entries: [keptSnippet({ id: 'marked', name: 'Marked', color: 'rose' })]
    })
    world.store.setSnippetColor('marked', 'amber')
    expect(world.persistCount()).toBe(1)
  })
})

import { describe, expect, it } from 'vitest'
import { foldAbove } from '../../../../src/Modules/QuickLook/Domain/foldAbove'
import type { Listing } from '../../../../src/Modules/QuickLook/Domain/Listing'
import type { QuickLookRow } from '../../../../src/Modules/QuickLook/Domain/QuickLookRow'
import { shelfRows } from '../../../../src/Modules/QuickLook/Domain/shelfRows'
import { listedRows } from '../../../../src/Modules/QuickLook/Renderer/listedRows'

const snippet = (id: string, updatedAt: number, isFavorite = false): QuickLookRow => ({
  kind: 'snippet',
  id,
  name: id,
  updatedAt,
  isFavorite
})
const tool = (id: string): QuickLookRow => ({ kind: 'command', id, name: id })
const TOOLS = [tool('json'), tool('jwt'), tool('uuid')]

const shelf = (over: Partial<Listing> = {}): QuickLookRow[] =>
  shelfRows({
    query: '',
    matchedTools: TOOLS,
    snippets: [
      snippet('pinned', 1, true),
      snippet('a', 50),
      snippet('b', 40),
      snippet('c', 30),
      snippet('d', 20),
      snippet('e', 10)
    ],
    isToolsOpen: false,
    ...over
  })
const shape = (rows: readonly QuickLookRow[]): string[] =>
  rows.map((row) => (row.kind === 'label' || row.kind === 'notice' ? `[${row.id}]` : row.id))

describe('the shelf', () => {
  it('is the pinned, the three edited last, then the rest and the tools folded', () => {
    expect(shape(shelf())).toEqual([
      '[pinned]',
      'pinned',
      '[recent]',
      'a',
      'b',
      'c',
      '__library__',
      '__tools__'
    ])
    expect(shelf().find((row) => row.kind === 'library')).toEqual({
      kind: 'library',
      id: '__library__',
      nameKey: 'quickLook.library',
      count: 2
    })
  })

  it('orders the recent by their last edit, a row never edited last', () => {
    const rows = shelf({
      snippets: [snippet('old', 1), { kind: 'snippet', id: 'none' }, snippet('new', 9)]
    })
    expect(shape(rows).slice(0, 4)).toEqual(['[recent]', 'new', 'old', 'none'])
  })

  it('unfolds the rest of the library, each marked as folded under it', () => {
    const rows = shelf({ isLibraryOpen: true })
    const header = rows.findIndex((row) => row.kind === 'library')
    expect(rows.slice(header + 1, header + 3)).toEqual([
      { ...snippet('d', 20), isFolded: true },
      { ...snippet('e', 10), isFolded: true }
    ])
  })

  it('lists the tools used last above the folds, and names the fold All tools then', () => {
    const rows = shelf({ recentTools: ['uuid', 'gone', 'uuid'] })
    expect(shape(rows).slice(6)).toEqual(['[tools]', 'uuid', '__library__', '__tools__'])
    expect(rows.at(-1)?.nameKey).toBe('quickLook.allTools')
  })

  it('has no library fold when three or fewer are unpinned, and no tools where none is offered', () => {
    expect(shape(shelf({ snippets: [snippet('a', 1)], matchedTools: [] }))).toEqual([
      '[recent]',
      'a'
    ])
  })

  it('is a start screen for an empty library: why, the row that creates, every tool', () => {
    expect(shape(shelf({ snippets: [] }))).toEqual([
      '[empty]',
      '__create__',
      '[tools]',
      'json',
      'jwt',
      'uuid'
    ])
    expect(shelf({ snippets: [] })[0]).toEqual({
      kind: 'notice',
      id: 'empty',
      nameKey: 'quickLook.noSnippetsYet'
    })
  })

  it('says the library could not be read, whatever it seems to hold', () => {
    const rows = shelf({ isLibraryUnreadable: true, matchedTools: [] })
    expect(rows).toEqual([
      { kind: 'notice', id: 'unreadable', nameKey: 'quickLook.libraryUnreadable' }
    ])
  })
})

describe('the group a selected row sits in', () => {
  const rows = [{ kind: 'snippet' }, { kind: 'library' }, { kind: 'snippet' }, { kind: 'tools' }]

  it('is the nearest fold header at or above it, and none above the first', () => {
    expect([0, 1, 2, 3].map((place) => foldAbove(rows, place))).toEqual([
      null,
      'library',
      'library',
      'tools'
    ])
  })
})

describe('a library that cannot be read', () => {
  it('offers no row that would write a snippet over it, while typing either', () => {
    const rows = listedRows({
      query: 'json',
      matchedTools: [tool('json')],
      snippets: [],
      isToolsOpen: true,
      isLibraryUnreadable: true
    })
    expect(rows.some((row) => row.kind === 'create')).toBe(false)
  })
})

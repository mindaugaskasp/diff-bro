import { describe, expect, it } from 'vitest'
import type { QuickLookRow } from '../../../../src/Modules/QuickLook/Domain/QuickLookRow'
import { isSelectableRow } from '../../../../src/Modules/QuickLook/Domain/isSelectableRow'
import { listedRows } from '../../../../src/Modules/QuickLook/Renderer/listedRows'
import { MATCH_CAP } from '../../../../src/Shared/Ui/Search/matchCap'

const library = (size: number): QuickLookRow[] =>
  Array.from({ length: size }, (_row, place) => ({
    kind: 'snippet',
    id: `s${String(place)}`,
    name: place === size - 1 ? 'note' : `a note ${String(place)}`
  }))

const searchOf = (size: number): QuickLookRow[] =>
  listedRows({ query: 'note', matchedTools: [], snippets: library(size), isToolsOpen: false })

describe('a search of a large library', () => {
  it('lists the fifty best matches, a name that starts with the query first, then how many more there are, then the row that creates', () => {
    const rows = searchOf(1000)
    expect(MATCH_CAP).toBe(50)
    expect(rows).toHaveLength(52)
    expect(rows[0]).toMatchObject({ id: 's999', name: 'note' })
    expect(rows.slice(-2)).toEqual([
      { kind: 'more', id: '__more__', count: 950 },
      { kind: 'create', id: '__create__', name: 'note' }
    ])
  })

  it('lists every match, and no count, up to the cap', () => {
    const rows = searchOf(50)
    expect(rows.map((row) => row.kind)).toEqual([
      ...Array.from({ length: 50 }, () => 'snippet'),
      'create'
    ])
  })

  it('never rests the selection on the count', () => {
    expect(searchOf(1000).filter((row) => !isSelectableRow(row))).toEqual([
      { kind: 'more', id: '__more__', count: 950 }
    ])
  })
})

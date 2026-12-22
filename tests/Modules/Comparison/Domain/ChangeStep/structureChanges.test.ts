import { describe, expect, it } from 'vitest'
import { structureChanges } from '../../../../../src/Modules/Comparison/Domain/ChangeStep/structureChanges'
import type { TreeRow } from '../../../../../src/Modules/Comparison/Domain/Structure/TreeRow'

const rowAt = (path: string, status: TreeRow['status']): TreeRow => ({
  depth: 0,
  label: path,
  path,
  parent: null,
  status,
  isContainer: false
})

describe('structureChanges', () => {
  it('lists the added, removed and changed rows in the order drawn, each at its place', () => {
    const rows = [
      rowAt('a', 'same'),
      rowAt('b', 'changed'),
      rowAt('c', 'same'),
      rowAt('d', 'removed'),
      rowAt('e', 'added')
    ]
    expect(structureChanges(rows)).toEqual([
      { key: 'b', row: 1 },
      { key: 'd', row: 3 },
      { key: 'e', row: 4 }
    ])
  })

  it('lists nothing where every row is the same', () => {
    expect(structureChanges([rowAt('a', 'same')])).toEqual([])
  })
})

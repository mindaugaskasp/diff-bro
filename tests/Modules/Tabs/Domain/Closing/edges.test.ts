import { describe, expect, it } from 'vitest'
import { nextActiveId } from '../../../../../src/Modules/Tabs/Domain/Closing/nextActiveId'
import { snapshotOf } from '../../../../../src/Modules/Tabs/Domain/Session/snapshotOf'
import { tabCost } from '../../../../../src/Modules/Tabs/Domain/Capacity/tabCost'

describe('which tab is shown where there is no strip', () => {
  it('is none where another tab closes, and the one it was where that one closes', () => {
    expect([nextActiveId(undefined, 'a', 'b'), nextActiveId(null, 'a', 'a')]).toEqual([null, 'a'])
  })
})

describe('a reformatted side whose text on disk was not kept as text', () => {
  it('is still known to be reformatted, with nothing to measure a change against', () => {
    const side = { name: 'a.json', path: '/a.json', content: '{}', edited: true, diskContent: 7 }
    expect(snapshotOf({ left: side })?.left).toEqual({
      name: 'a.json',
      path: '/a.json',
      content: '{}',
      edited: true,
      diskContent: undefined
    })
  })
})

describe('what a grid that is no grid costs', () => {
  it('is nothing for a sheet with no rows, or one that is no sheet', () => {
    const odd = { kind: 'spreadsheet', sheets: [{ name: 'S', rows: 'none' }, 'sheet', null] }
    expect(tabCost({ snapshot: { left: odd } })).toBe(0)
    const ragged = { kind: 'spreadsheet', sheets: [{ rows: ['row', [1, 2]] }] }
    expect(tabCost({ snapshot: { left: ragged } })).toBe(0)
  })
})

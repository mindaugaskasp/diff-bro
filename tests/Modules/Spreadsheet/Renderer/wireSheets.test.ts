import { describe, expect, it } from 'vitest'
import { wireSheets } from '../../../../src/Modules/Spreadsheet/Renderer/wireSheets'

describe('wireSheets', () => {
  it('keeps what has a name, and drops what is not a sheet at all', () => {
    const named = { name: 'Data', rows: [[1]] }
    const bare = { name: '' }
    expect(wireSheets([named, null, 'Data', 7, { name: 7 }, { rows: [] }, bare])).toEqual([
      named,
      bare
    ])
  })
})

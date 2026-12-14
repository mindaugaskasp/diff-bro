import { describe, expect, it } from 'vitest'
import {
  comparisonAdapters,
  comparisonSemantics
} from '../../../../src/App/RendererProcess/Comparison/comparisonSemantics'

const CSV = { name: 'a.csv', content: 'id,name\n1,Ada\n' }

describe('comparisonSemantics delimited text', () => {
  it('reads two delimited files of one kind as that kind', () => {
    expect(comparisonSemantics.delimiter(CSV, { ...CSV, name: 'b.csv' })).toBe(',')
  })

  it('reads a missing side, and one whose content is not text, as an empty grid', () => {
    const empty = [expect.objectContaining({ rows: [] })]
    expect(comparisonSemantics.gridOf(null, ',')).toEqual(empty)
    expect(comparisonSemantics.gridOf({ name: 'a.csv', content: 7 }, ',')).toEqual(empty)
  })

  it('reads the rows of a delimited side', () => {
    const rows = [
      ['id', 'name'],
      [1, 'Ada']
    ]
    expect(comparisonSemantics.gridOf(CSV, ',')).toEqual([expect.objectContaining({ rows })])
  })
})

describe('comparisonAdapters', () => {
  it('reads a workbook main parsed, and one it sent no sheets for', () => {
    const sheets = [{ name: 'Sheet1', rows: [['a']] }]
    const workbook = { name: 'a.xlsx', kind: 'spreadsheet', sheets }
    const empty = { name: 'b.xlsx', kind: 'spreadsheet' }
    expect(comparisonAdapters.kindOf(workbook)).toBe('spreadsheet')
    expect(comparisonAdapters.comparableOf(empty)).toEqual({ kind: 'spreadsheet', sheets: [] })
    expect(comparisonAdapters.isSameContent(workbook, empty)).toBe(false)
  })
})

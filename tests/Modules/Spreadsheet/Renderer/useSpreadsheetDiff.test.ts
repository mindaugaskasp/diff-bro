import { describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import type { WireSheet } from '../../../../src/Modules/Spreadsheet/Contract/WireSheetSchema'
import { useSpreadsheetDiff } from '../../../../src/Modules/Spreadsheet/Renderer/useSpreadsheetDiff'
import { mountedIn } from '../../../Shared/Ui/mountedIn'

const sheet = (name: string, cell: number): WireSheet => ({ name, rows: [[cell]] })

const ledger = (profit: number, margin: number): WireSheet => ({
  name: 'A',
  rows: [
    ['Metric', 'Region', 'Owner', 'Unit', 'Profit', 'Margin'],
    ['Revenue', 'West', 'Ana', 'EUR', profit, margin],
    ['Costs', 'West', 'Ana', 'EUR', 640, 12]
  ]
})

describe('useSpreadsheetDiff', () => {
  it('selects a sheet that exists and ignores one that does not', () => {
    const books = { left: [sheet('A', 1), sheet('B', 2)], right: [sheet('A', 1), sheet('B', 3)] }
    const { answer } = mountedIn(() => useSpreadsheetDiff(() => books))
    answer.select(1)
    answer.select(2)
    answer.select(-1)
    expect(answer.activeSheet.value?.name).toBe('B')
    expect(answer.totals.value).toEqual({ changed: 0, added: 1, removed: 1, columns: 0 })
  })

  it('counts every changed cell, so the band agrees with the steps through them', () => {
    const books = { left: [ledger(1180, 30)], right: [ledger(1200, 31)] }
    const { answer } = mountedIn(() => useSpreadsheetDiff(() => books))
    expect(answer.totals.value).toEqual({ changed: 2, added: 0, removed: 0, columns: 0 })
  })

  it('shows the last sheet where the one selected is gone, and none where none is left', () => {
    const books = shallowRef({ left: [sheet('A', 1), sheet('B', 2)], right: [sheet('A', 1)] })
    const { answer } = mountedIn(() => useSpreadsheetDiff(() => books.value))
    answer.select(1)
    books.value = { left: [sheet('A', 1)], right: [] }
    expect(answer.activeSheet.value?.name).toBe('A')
    books.value = { left: [], right: [] }
    expect(answer.activeSheet.value).toBeNull()
    expect(answer.isIdentical.value).toBe(true)
  })
})

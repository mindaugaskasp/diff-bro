import { describe, expect, it } from 'vitest'
import { type VNode, h } from 'vue'
import type { WireSheet } from '../../../../../src/Modules/Spreadsheet/Contract/WireSheetSchema'
import SpreadsheetStatusBand from '../../../../../src/Modules/Spreadsheet/Renderer/Components/SpreadsheetStatusBand.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { QUARTERS, sheetDiffOf } from './sheetDiffs'

const TOTALS = { changed: 2, added: 1, removed: 3, columns: 0 }

type BandProps = Parameters<typeof mountComponent<typeof SpreadsheetStatusBand>>[1]

// Each phrase the band shows, in order: its own spans, then those at its end.
function bandText(props: BandProps): string {
  const { root } = mountComponent(SpreadsheetStatusBand, props)
  const phrases = [...root.querySelectorAll('.status-band > span:not(.band-end), .band-end > span')]
  return phrases.map((phrase) => phrase.textContent.replaceAll(/\s+/g, ' ').trim()).join(' | ')
}

const underNotes = (count: number): WireSheet => ({
  name: 'Sales',
  rows: [...Array.from({ length: count }, () => ['note']), ...(QUARTERS.rows ?? [])]
})

const ORIGIN = { slots: { origin: (): VNode => h('i', { class: 'origin' }, 'from Ana') } }

describe('SpreadsheetStatusBand', () => {
  it('seats what the shell says of where the diff came from in its band, ahead of the band’s end', () => {
    const band = mountComponent(
      SpreadsheetStatusBand,
      { totals: TOTALS, rowCount: 4, sheetCount: 1 },
      ORIGIN
    )
    expect(band.find('.status-band > .origin').nextElementSibling?.className).toContain('band-end')
  })

  it('counts the cells, rows and sheets, and leaves out columns that did not move', () => {
    expect(bandText({ totals: TOTALS, rowCount: 4, sheetCount: 1 })).toBe(
      'Cells 2 changed | Rows 1 added · 3 removed | 4 rows | 1 sheet'
    )
  })

  it('counts the columns that moved', () => {
    const totals = { ...TOTALS, columns: 2 }
    expect(bandText({ totals, rowCount: 4, sheetCount: 2 })).toContain('Columns 2 moved')
  })

  it('says which file alone holds a sheet, in place of the counts', () => {
    const sheet = sheetDiffOf([], [{ name: 'Notes', rows: [['a']] }])
    expect(bandText({ totals: TOTALS, rowCount: 1, sheetCount: 1, sheet })).toBe(
      '“Notes” is only in the right file | 1 rows | 1 sheet'
    )
  })

  it('says nothing of a header on the first row, or of columns paired by position', () => {
    const onTop = sheetDiffOf([QUARTERS], [QUARTERS])
    expect(onTop.headerRows).toEqual({ left: 0, right: 0 })
    expect(bandText({ totals: TOTALS, rowCount: 3, sheetCount: 1, sheet: onTop })).not.toContain(
      'Header'
    )
    const unlabelled = sheetDiffOf([{ name: 'S', rows: [[1]] }], [{ name: 'S', rows: [[1]] }])
    expect(unlabelled.headerRows).toBeNull()
    expect(
      bandText({ totals: TOTALS, rowCount: 1, sheetCount: 1, sheet: unlabelled })
    ).not.toContain('Header')
  })

  it('names a lower header row once where both sides agree, and each where they differ', () => {
    const both = sheetDiffOf([underNotes(1)], [underNotes(1)])
    expect(bandText({ totals: TOTALS, rowCount: 4, sheetCount: 1, sheet: both })).toContain(
      'Header row 2 | 4 rows'
    )
    const apart = sheetDiffOf([QUARTERS], [underNotes(2)])
    expect(bandText({ totals: TOTALS, rowCount: 5, sheetCount: 1, sheet: apart })).toContain(
      'Header row 1 · 3'
    )
    const leftLower = sheetDiffOf([underNotes(1)], [QUARTERS])
    expect(bandText({ totals: TOTALS, rowCount: 4, sheetCount: 1, sheet: leftLower })).toContain(
      'Header row 2 · 1'
    )
  })

  it('ends with where the reader stands among the changes, and passes a step on', () => {
    const band = mountComponent(SpreadsheetStatusBand, {
      totals: TOTALS,
      rowCount: 4,
      sheetCount: 1,
      place: 2,
      changeCount: 6
    })
    expect(band.find('.band-end > :last-child .change-place').textContent).toBe('Change 2 of 6')
    band.find('button[aria-label="Next change (F7)"]').click()
    expect(band.emissions('step')).toEqual([[1]])
  })

  it('shows no arrows with no change to stand on', () => {
    const band = mountComponent(SpreadsheetStatusBand, {
      totals: TOTALS,
      rowCount: 4,
      sheetCount: 1
    })
    expect(band.root.querySelector('.change-steps')).toBeNull()
  })
})

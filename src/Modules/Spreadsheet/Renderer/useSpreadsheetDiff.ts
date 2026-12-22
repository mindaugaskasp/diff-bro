import { type ComputedRef, type Ref, computed, ref } from 'vue'
import type { WireSheet } from '../Contract/WireSheetSchema'
import { changedColumns } from '../Domain/ChangeStep/changedColumns'
import type { SheetDiff } from '../Domain/SheetDiff/SheetDiff'
import { diffWorkbooks } from './diffWorkbooks'
import { type KeyColumns, useKeyColumns } from './useKeyColumns'
import { type ToleranceChoice, useToleranceChoice } from './useToleranceChoice'

// The two grids on show, as whatever holds them hands them over.
export type GridSource = () => {
  readonly left: readonly WireSheet[]
  readonly right: readonly WireSheet[]
}

interface Totals {
  readonly changed: number
  readonly added: number
  readonly removed: number
  readonly columns: number
}

export interface SpreadsheetDiff extends ToleranceChoice, Omit<KeyColumns, 'bySheet'> {
  readonly sheets: ComputedRef<SheetDiff[]>
  readonly active: Ref<number>
  readonly activeSheet: ComputedRef<SheetDiff | null>
  readonly totals: ComputedRef<Totals>
  readonly isIdentical: ComputedRef<boolean>
  select: (index: number) => void
  readonly isShowingFormulas: Ref<boolean>
  // Formulas are worth offering only where a sheet holds one.
  readonly hasFormulas: ComputedRef<boolean>
}

const NOTHING: Totals = { changed: 0, added: 0, removed: 0, columns: 0 }

// Cells, as the stepper walks them: a changed row counts once for each of its cells.
const changedCellCount = (sheet: SheetDiff): number =>
  sheet.rows
    .filter((entry) => entry.status === 'changed')
    .reduce((count, entry) => count + changedColumns(entry).length, 0)

const totalsOf = (sheets: readonly SheetDiff[]): Totals =>
  sheets.reduce(
    (sum, sheet) => ({
      changed: sum.changed + changedCellCount(sheet),
      added: sum.added + sheet.stats.added,
      removed: sum.removed + sheet.stats.removed,
      columns: sum.columns + sheet.columnsAdded + sheet.columnsRemoved
    }),
    NOTHING
  )

type Summary = Pick<SpreadsheetDiff, 'totals' | 'isIdentical' | 'hasFormulas'>

function summaryOf(sheets: ComputedRef<SheetDiff[]>): Summary {
  const totals = computed(() => totalsOf(sheets.value))
  return {
    totals,
    isIdentical: computed(() => Object.values(totals.value).every((count) => count === 0)),
    hasFormulas: computed(() => sheets.value.some((sheet) => sheet.hasFormulas))
  }
}

// The comparison of the two loaded grids, sheet by sheet, and the sheet on
// show.
export function useSpreadsheetDiff(grids: GridSource): SpreadsheetDiff {
  const active = ref(0)
  const choice = useToleranceChoice()
  const { bySheet, ...keys } = useKeyColumns(
    () => activeSheet.value?.name,
    [(): unknown => grids().left, (): unknown => grids().right]
  )
  const sheets = computed(() => {
    const request = { tolerance: choice.tolerance.value, keyColumns: bySheet.value }
    return diffWorkbooks(grids().left, grids().right, request)
  })
  // The last sheet, where the one selected is gone.
  const activeSheet = computed(
    () => sheets.value[Math.min(active.value, sheets.value.length - 1)] ?? null
  )
  const select = (index: number): void => {
    if (index >= 0 && index < sheets.value.length) active.value = index
  }
  const shown = { sheets, active, activeSheet, select, isShowingFormulas: ref(false) }
  return { ...shown, ...summaryOf(sheets), ...choice, ...keys }
}

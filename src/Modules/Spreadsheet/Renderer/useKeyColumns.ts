import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'

export interface KeyColumns {
  readonly bySheet: Ref<Map<string, number[]>>
  readonly activeKeyColumns: ComputedRef<number[]>
  toggleKeyColumn: (index: number) => void
  clearKeyColumns: () => void
}

const toggledColumns = (columns: readonly number[], index: number): number[] =>
  columns.includes(index)
    ? columns.filter((kept) => kept !== index)
    : [...columns, index].toSorted((first, second) => first - second)

// The columns that name a row, held for each sheet: they differ from sheet
// to sheet, so one choice for the workbook would be wrong on the second
// tab. A sheet's name comes from the file, so they are held in a Map. They
// are held by name, and two workbooks share names, so they are forgotten
// when either grid is replaced.
export function useKeyColumns(
  sheetName: () => string | undefined,
  resetOn: readonly (() => unknown)[] = []
): KeyColumns {
  const bySheet = ref(new Map<string, number[]>())
  if (resetOn.length > 0) {
    watch([...resetOn], () => {
      bySheet.value.clear()
    })
  }
  const activeKeyColumns = computed(() => bySheet.value.get(sheetName() ?? '') ?? [])
  const toggleKeyColumn = (index: number): void => {
    const name = sheetName() ?? ''
    if (name === '') return
    const next = toggledColumns(activeKeyColumns.value, index)
    if (next.length > 0) bySheet.value.set(name, next)
    else bySheet.value.delete(name)
  }
  const clearKeyColumns = (): void => {
    bySheet.value.delete(sheetName() ?? '')
  }
  return { bySheet, activeKeyColumns, toggleKeyColumn, clearKeyColumns }
}

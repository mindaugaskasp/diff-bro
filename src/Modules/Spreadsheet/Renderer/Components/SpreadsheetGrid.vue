<script setup lang="ts">
import { cellText } from '../../Domain/Sheet/cellText'
import { columnName } from '../../Domain/Formula/columnName'
import { metaAt } from '../../Domain/Sheet/metaAt'
import type { MetaIndex } from '../../Domain/SheetDiff/SheetDiff'
import type { CellMeta } from '../../Domain/Sheet/CellMeta'
import type { SheetRow } from '../../Domain/Sheet/SheetRow'
import type { AlignedColumn } from '../../Domain/SheetDiff/AlignedColumn'
import type { RowEntry } from '../../Domain/SheetDiff/RowEntry'

const props = withDefaults(
  defineProps<{
    rows: readonly RowEntry[]
    side: 'left' | 'right'
    columns: readonly AlignedColumn[]
    meta: MetaIndex
    hiddenRows: ReadonlySet<number>
    isShowingFormulas?: boolean
    hoveredRow?: number
    padTop?: number
    padBottom?: number
    // The change stood on, its row counted among the rows handed over.
    current?: { readonly row: number; readonly column: number | null } | null
  }>(),
  { isShowingFormulas: false, hoveredRow: -1, padTop: 0, padBottom: 0, current: null }
)
const emit = defineEmits<{ hover: [row: number] }>()

const isLeft = (): boolean => props.side === 'left'
const cellsOf = (entry: RowEntry): SheetRow | null => (isLeft() ? entry.left : entry.right)
const rowIndex = (entry: RowEntry): number | null => (isLeft() ? entry.leftIndex : entry.rightIndex)
// Null where this side lacks the column: it draws as a ghost, so both grids stay aligned.
const columnIndex = (column: AlignedColumn): number | null =>
  isLeft() ? column.left : column.right

const isHiddenRow = (entry: RowEntry): boolean => props.hiddenRows.has(rowIndex(entry) ?? -1)

const OWN_STATUS = { left: 'removed', right: 'added' } as const

function statusClass(entry: RowEntry): string {
  if (entry.status === 'changed') return 'changed'
  return entry.status === OWN_STATUS[props.side] ? entry.status : ''
}

function rowClass(entry: RowEntry): string {
  if (cellsOf(entry) === null) return 'ghost'
  return [statusClass(entry), isHiddenRow(entry) ? 'row-hidden' : ''].filter(Boolean).join(' ')
}

function columnClass(column: AlignedColumn): string {
  if (columnIndex(column) === null) return 'ghost-col'
  if (column.left === null) return 'col-added'
  return column.right === null ? 'col-removed' : ''
}

function metaOf(entry: RowEntry, column: AlignedColumn): CellMeta | null {
  return metaAt(props.meta, rowIndex(entry), columnIndex(column))
}

function cellClass(entry: RowEntry, column: AlignedColumn, display: number): string[] {
  const index = columnIndex(column)
  const meta = metaOf(entry, column)
  const flags = {
    num: index !== null && typeof cellsOf(entry)?.[index] === 'number',
    'cell-chg': entry.changed.includes(display),
    'cell-fchg': entry.formulaChanged.includes(display),
    'has-f': Boolean(meta?.formula),
    err: meta?.isError === true
  }
  const set = Object.entries(flags).flatMap(([name, isSet]) => (isSet ? [name] : []))
  return [...set, columnClass(column)].filter(Boolean)
}

const isCurrentRow = (row: number): boolean =>
  props.current?.row === row && props.current.column === null
const isCurrentCell = (row: number, display: number): boolean =>
  props.current?.row === row && props.current.column === display

function textOf(entry: RowEntry, column: AlignedColumn): string {
  const index = columnIndex(column)
  if (index === null) return ''
  return cellText(cellsOf(entry)?.[index], metaOf(entry, column), props.isShowingFormulas)
}

function rowLabel(entry: RowEntry): string {
  const index = rowIndex(entry)
  return cellsOf(entry) === null || index === null ? '·' : String(index + 1)
}

function columnLabel(column: AlignedColumn): string {
  const index = columnIndex(column)
  return index === null ? '·' : columnName(index)
}
</script>

<template>
  <table class="grid">
    <thead>
      <tr>
        <th class="rownum"></th>
        <th
          v-for="(column, display) in columns"
          :key="display"
          :class="columnClass(column)"
          :data-tip="column.name"
        >
          {{ columnLabel(column) }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-if="padTop" class="pad" :style="{ height: `${padTop}px` }" aria-hidden="true"></tr>
      <tr
        v-for="(entry, row) in rows"
        :key="row"
        :class="[rowClass(entry), { hover: row === hoveredRow, current: isCurrentRow(row) }]"
        @mouseenter="emit('hover', row)"
      >
        <th
          class="rownum"
          :data-tip="isHiddenRow(entry) ? $t('spreadsheetGrid.hiddenInSource') : null"
        >
          {{ rowLabel(entry) }}
        </th>
        <td
          v-for="(column, display) in columns"
          :key="display"
          :class="[
            cellClass(entry, column, display),
            { 'cell-current': isCurrentCell(row, display) }
          ]"
        >
          {{ textOf(entry, column) }}
        </td>
      </tr>
      <tr
        v-if="padBottom"
        class="pad"
        :style="{ height: `${padBottom}px` }"
        aria-hidden="true"
      ></tr>
    </tbody>
  </table>
</template>

<style scoped src="../Styles/SpreadsheetGrid.css"></style>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { presentOf } from '../../../../Shared/Kernel/presentOf'
import { zoomedPx } from '../../../../Shared/Kernel/zoomedPx'
import { useChangeWalk } from '../../../../Shared/Ui/ChangeStep/useChangeWalk'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { scrollToRow } from '../../../../Shared/Ui/Row/scrollToRow'
import { useVirtualRows } from '../../../../Shared/Ui/Row/useVirtualRows'
import { gridChanges } from '../../Domain/ChangeStep/gridChanges'
import { changeRegister } from '../../Domain/ChangeRegister/changeRegister'
import { GRID_ROW_HEIGHT } from '../../Domain/Sheet/gridRowHeight'
import { toCsv } from '../../Domain/Delimited/toCsv'
import type { GridViewerDesk } from '../GridViewerDesk'
import { TOLERANCES } from '../tolerances'
import { TOLERANCE_UNITS } from '../toleranceUnits'
import { useSpreadsheetDiff } from '../useSpreadsheetDiff'
import { wireSheets } from '../wireSheets'
import RowMatchMenu from './RowMatchMenu.vue'
import SheetTabBar from './SheetTabBar.vue'
import SpreadsheetGrid from './SpreadsheetGrid.vue'
import SpreadsheetStatusBand from './SpreadsheetStatusBand.vue'

// Two workbooks, or two delimited texts, compared as grids side by side.
// The names of the two sides are the comparison's to draw, in the slot.
const props = defineProps<{ desk: GridViewerDesk }>()

const {
  sheets,
  active,
  activeSheet,
  totals,
  isIdentical,
  select,
  isShowingFormulas,
  hasFormulas,
  toleranceId,
  customValue,
  customUnit,
  activeKeyColumns,
  toggleKeyColumn,
  clearKeyColumns
} = useSpreadsheetDiff(() => {
  const { left, right } = props.desk.grids()
  return { left: wireSheets(left), right: wireSheets(right) }
})
const everyRow = computed(() => activeSheet.value?.rows ?? [])
// The grids scroll as one box, which is what a picture is taken of and
// what the row window is measured from. One window drives both grids, or
// the sides would scroll out of line.
const box = ref<HTMLElement | null>(null)
props.desk.captureRegion(box)
const rowHeight = computed(() => zoomedPx(GRID_ROW_HEIGHT, props.desk.zoom()))
const view = useVirtualRows(box, () => everyRow.value.length, rowHeight)
const windowed = computed(() => everyRow.value.slice(view.value.start, view.value.end))
// The header sticks over the rows, so a row under it is not yet in sight.
const steps = useChangeWalk({
  changes: () => gridChanges(activeSheet.value),
  stepRequest: props.desk.stepRequest,
  reveal: (change): void => {
    scrollToRow(box.value, { index: change.row, rowHeight: rowHeight.value, lead: rowHeight.value })
    void nextTick(() => {
      const cells = presentOf(box.value, 'the box of the grids').querySelectorAll('.cell-current')
      ;[...cells].at(-1)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
  }
})
const currentMark = computed(() => {
  const current = steps.current.value
  return current && { row: current.row - view.value.start, column: current.column }
})
// Two tables, so hovering a row in one cannot reach the row beside it.
const hoveredRow = ref(-1)
const SIDES = ['left', 'right'] as const
const formulasTipKey = computed(() =>
  isShowingFormulas.value
    ? 'spreadsheetDiffViewer.backToTheValues'
    : 'spreadsheetDiffViewer.showFormulasNotResults'
)

onMounted(() => {
  props.desk.clearLineStats()
})

async function exportRegister(): Promise<void> {
  const rows = changeRegister(sheets.value)
  await props.desk.exportRegister({ count: rows.length - 1, text: toCsv(rows) })
}
</script>

<template>
  <div class="sheet-viewer">
    <!-- The grid's own chrome: its tabs on the left, the controls that change
         what the grid SAYS on the right. -->
    <div class="sheet-bar band">
      <SheetTabBar :sheets="sheets" :active="active" @select="select" />
      <div class="grid-tools">
        <span class="tip-host" :data-tip="$t('spreadsheetDiffViewer.numbersCloserThanThisCount')">
          <SegmentedControl
            v-model:picked="toleranceId"
            :label="$t('spreadsheetDiffViewer.tolerance')"
            :options="TOLERANCES"
          />
        </span>
        <!-- Only when asked for, so the band does not grow for the four presets
             that cover the common thresholds. -->
        <template v-if="toleranceId === 'custom'">
          <input
            v-model="customValue"
            class="tol-value"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
            placeholder="0"
            :aria-label="$t('spreadsheetDiffViewer.customTolerance')"
            :data-tip="$t('spreadsheetDiffViewer.leaveItEmptyToCompare')"
          />
          <SegmentedControl
            v-model:picked="customUnit"
            is-compact
            :label="$t('spreadsheetDiffViewer.unit')"
            :options="TOLERANCE_UNITS"
          />
        </template>
        <RowMatchMenu
          v-if="activeSheet && activeSheet.present === 'both'"
          :columns="activeSheet.columns"
          :key-columns="activeKeyColumns"
          :duplicate-keys="activeSheet.duplicateKeys"
          @toggle="toggleKeyColumn"
          @clear="clearKeyColumns"
        />
        <button
          v-if="hasFormulas"
          class="btn btn-sm"
          :class="{ active: isShowingFormulas }"
          :data-tip="$t(formulasTipKey)"
          @click="isShowingFormulas = !isShowingFormulas"
        >
          <AppIcon name="braces" />
          {{ $t('spreadsheetDiffViewer.formulas') }}
        </button>
        <button
          class="btn btn-sm"
          :data-tip="$t('spreadsheetDiffViewer.saveEveryChangeAsA')"
          :disabled="isIdentical"
          @click="exportRegister"
        >
          <AppIcon name="table" />
          {{ $t('spreadsheetDiffViewer.register') }}
        </button>
      </div>
    </div>

    <div v-if="isIdentical" class="identical-row">
      <AppIcon name="check" class="ok" />
      <span>{{ $t('spreadsheetDiffViewer.noDifferencesEverySheetMatches') }}</span>
    </div>

    <slot name="labels" />
    <div
      v-if="activeSheet"
      ref="box"
      class="grids"
      :style="{ '--grid-row-h': `${rowHeight}px` }"
      @mouseleave="hoveredRow = -1"
    >
      <SpreadsheetGrid
        v-for="side in SIDES"
        :key="side"
        :rows="windowed"
        :side="side"
        :columns="activeSheet.columns"
        :meta="side === 'left' ? activeSheet.leftMeta : activeSheet.rightMeta"
        :hidden-rows="side === 'left' ? activeSheet.leftHidden : activeSheet.rightHidden"
        :is-showing-formulas="isShowingFormulas"
        :hovered-row="hoveredRow"
        :pad-top="view.padTop"
        :pad-bottom="view.padBottom"
        :current="currentMark"
        @hover="hoveredRow = $event"
      />
    </div>

    <SpreadsheetStatusBand
      :sheet="activeSheet"
      :totals="totals"
      :row-count="everyRow.length"
      :sheet-count="sheets.length"
      :place="steps.place.value"
      :change-count="steps.count.value"
      @step="steps.step"
    >
      <template #origin><slot name="origin" /></template>
    </SpreadsheetStatusBand>
  </div>
</template>

<style scoped src="../Styles/SpreadsheetDiffViewer.css"></style>

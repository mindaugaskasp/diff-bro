<script setup lang="ts">
import { computed } from 'vue'
import ChangeStepper from '../../../../Shared/Ui/ChangeStep/ChangeStepper.vue'
import type { SheetDiff } from '../../Domain/SheetDiff/SheetDiff'

interface Totals {
  readonly changed: number
  readonly added: number
  readonly removed: number
  readonly columns: number
}

// What changed on the sheet on show, in words, under the grids.
const props = withDefaults(
  defineProps<{
    totals: Totals
    rowCount: number
    sheetCount: number
    sheet?: SheetDiff | null
    place?: number
    changeCount?: number
  }>(),
  { sheet: null, place: 1, changeCount: 0 }
)
const emit = defineEmits<{ step: [delta: 1 | -1] }>()

// Said only where the headers were not on the first row; counted from
// one, as the grid's gutter counts.
const headerNote = computed(() => {
  const found = props.sheet?.headerRows
  if (!found || (found.left === 0 && found.right === 0)) return null
  return { left: found.left + 1, right: found.right + 1 }
})
</script>

<template>
  <div class="status-band">
    <span v-if="sheet && sheet.present !== 'both'" class="only">
      {{ $t('spreadsheetDiffViewer.sheetOnlyIn', { name: sheet.name, side: sheet.present }) }}
    </span>
    <template v-else>
      <span>
        {{ $t('spreadsheetDiffViewer.cells') }}
        <span class="chg cells">{{ $t('count.changed', totals.changed) }}</span>
      </span>
      <span>
        {{ $t('spreadsheetDiffViewer.rows') }}
        <span class="add">{{ $t('count.added', totals.added) }}</span> ·
        <span class="del">{{ $t('count.removed', totals.removed) }}</span>
      </span>
      <span v-if="totals.columns > 0">
        {{ $t('spreadsheetDiffViewer.columns') }}
        <span class="chg cols">{{ $t('count.moved', totals.columns) }}</span>
      </span>
    </template>
    <slot name="origin" />
    <span class="band-end">
      <span v-if="headerNote">
        {{
          headerNote.left === headerNote.right
            ? $t('spreadsheetDiffViewer.headerRow', { row: headerNote.left })
            : $t('spreadsheetDiffViewer.headerRowEachSide', headerNote)
        }}
      </span>
      <span>{{ $t('count.rows', rowCount) }}</span>
      <span>{{ $t('count.sheets', sheetCount) }}</span>
      <ChangeStepper :place="place" :total="changeCount" @step="emit('step', $event)" />
    </span>
  </div>
</template>

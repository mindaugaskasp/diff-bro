<script setup lang="ts">
import { computed, ref } from 'vue'
import ChangeStepper from '../../../../Shared/Ui/ChangeStep/ChangeStepper.vue'
import { useChangeWalk } from '../../../../Shared/Ui/ChangeStep/useChangeWalk'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { scrollToRow } from '../../../../Shared/Ui/Row/scrollToRow'
import { structureChanges } from '../../Domain/ChangeStep/structureChanges'
import { STRUCTURE_ROW_HEIGHT } from '../../Domain/Structure/structureRowHeight'
import type { TreeRow } from '../../Domain/Structure/TreeRow'
import { visibleStructureRows } from '../../Domain/Structure/visibleStructureRows'
import { zoomedPx } from '../../../../Shared/Kernel/zoomedPx'
import { useVirtualRows } from '../../../../Shared/Ui/Row/useVirtualRows'
import type { ViewerDesk } from '../Viewer/ViewerDesk'
import PaneLabels from './PaneLabels.vue'

// The structure-aware view: one tree of the two documents merged, each row
// marked with what happened to it. Rows carry their own depth, so this is
// a flat list.
const props = defineProps<{ desk: ViewerDesk }>()
const store = props.desk.comparison()

const tree = computed(() => store.structureDiff())
const isIdentical = computed(() => {
  const stats = tree.value?.stats
  return stats !== undefined && stats.added + stats.removed + stats.changed === 0
})
// Unchanged rows are the bulk of a config file and say nothing, so they
// fold away unless the reader asks for the whole document.
const shown = computed(() => visibleStructureRows(tree.value?.rows ?? [], store.structureShowAll))
const box = ref<HTMLElement | null>(null)
props.desk.captureRegion(box)
// The row height moves with the zoom, or the padding would describe a list
// of another size than the one drawn.
const rowHeight = computed(() => zoomedPx(STRUCTURE_ROW_HEIGHT, props.desk.zoom()))
const view = useVirtualRows(box, () => shown.value.length, rowHeight)
const windowed = computed(() => shown.value.slice(view.value.start, view.value.end))
const steps = useChangeWalk({
  changes: () => structureChanges(shown.value),
  stepRequest: () => store.changeStep,
  reveal: (change): void => {
    scrollToRow(box.value, { index: change.row, rowHeight: rowHeight.value })
  }
})
const isCurrent = (row: TreeRow): boolean => String(row.path) === steps.current.value?.key
const cappedAt = computed(() =>
  tree.value !== null && tree.value.hiddenCount > 0 ? tree.value.rows.length : null
)

const MARKS = { added: '+', removed: '−', changed: '~', same: '' } as const
const isRetyped = (row: TreeRow): boolean =>
  row.status === 'changed' && row.leftType !== row.rightType
</script>

<template>
  <div class="structure-diff">
    <PaneLabels :store="store" />
    <div v-if="isIdentical" class="identical-row">
      <AppIcon name="check" class="ok" />
      <span>{{ $t('structureDiffViewer.noDifferencesTheTwoDocuments') }}</span>
    </div>

    <div v-else-if="!tree" class="sd-empty">
      {{
        $t('structureDiffViewer.noLongerReadable', {
          format: store.structuredFormat() ?? $t('structureDiffViewer.structuredData')
        })
      }}
    </div>

    <div
      v-else
      ref="box"
      class="sd-rows"
      role="list"
      :aria-label="$t('structureDiffViewer.structuralDifferences')"
      :style="{ '--sd-row-h': `${rowHeight}px` }"
    >
      <div class="sd-pad" :style="{ height: `${view.padTop}px` }"></div>
      <div
        v-for="row in windowed"
        :key="String(row.path)"
        class="sd-row"
        :class="[row.status, { current: isCurrent(row) }]"
        role="listitem"
        :aria-current="isCurrent(row) ? 'true' : undefined"
        :style="{ '--indent': row.depth }"
      >
        <span class="sd-mark" aria-hidden="true">{{ MARKS[row.status] }}</span>
        <span class="sd-key">{{ row.label }}</span>
        <template v-if="!row.isContainer">
          <span v-if="row.left !== undefined" class="sd-val old">{{ row.left }}</span>
          <span v-if="row.status === 'changed'" class="sd-arrow" aria-hidden="true">→</span>
          <span v-if="row.right !== undefined && row.status !== 'same'" class="sd-val new">{{
            row.right
          }}</span>
          <span v-if="isRetyped(row)" class="sd-type"
            >{{ row.leftType }} → {{ row.rightType }}</span
          >
        </template>
      </div>
      <div class="sd-pad" :style="{ height: `${view.padBottom}px` }"></div>
    </div>

    <div class="status-band">
      <span>
        {{ $t('structureDiffViewer.keys') }}
        <span class="add">{{ $t('count.added', tree?.stats.added ?? 0) }}</span> ·
        <span class="chg">{{ $t('count.changed', tree?.stats.changed ?? 0) }}</span> ·
        <span class="del">{{ $t('count.removed', tree?.stats.removed ?? 0) }}</span>
      </span>
      <span v-if="cappedAt !== null" class="capped">{{
        $t('structureDiffViewer.firstRowsShown', { n: cappedAt })
      }}</span>
      <span>{{ $t('count.rows', shown.length) }}</span>
      <slot name="origin" />
      <span class="band-end">
        <label class="sd-all">
          <input
            type="checkbox"
            :checked="store.structureShowAll"
            @change="store.showAllStructure(!store.structureShowAll)"
          />
          {{ $t('structureDiffViewer.showUnchanged') }}
        </label>
        <ChangeStepper :place="steps.place.value" :total="steps.count.value" @step="steps.step" />
      </span>
    </div>
  </div>
</template>

<style scoped src="../Styles/StructureDiffViewer.css"></style>

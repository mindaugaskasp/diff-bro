<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import type { StreamRow } from '../../Domain/RowPlan/RowPlan'
import { useStreamedDiff } from '../StreamedDiff/useStreamedDiff'
import type { ViewerDesk } from '../Viewer/ViewerDesk'
import PaneLabels from './PaneLabels.vue'
import StreamedMarker from './StreamedMarker.vue'

// Two panes of rows of one height over one scrolling box, for files too
// large to hold in an editor. The padding that stands in for the rows not
// drawn is computed from that height.
const props = defineProps<{ desk: ViewerDesk }>()
const store = props.desk.comparison()
const box = ref<HTMLElement | null>(null)
const {
  rows,
  window: view,
  rowHeight,
  total,
  summary,
  error,
  isLoading
} = useStreamedDiff(box, props.desk)

props.desk.captureRegion(box)

const rowStyle = computed(() => ({ height: `${rowHeight.value.toString()}px` }))
const isIdentical = computed(() => summary.value?.additions === 0 && summary.value.deletions === 0)
const message = computed(() => {
  if (error.value === 'not-permitted') return t('streamedDiffViewer.notPermitted')
  if (error.value !== null) return t('streamedDiffViewer.unreadable')
  return store.isStreamedPairReady() ? null : t('streamedDiffViewer.needsAnotherFile')
})
const lineLabel = (line: number | null): string => (line === null ? '' : (line + 1).toString())
// The left pane shows what went, the right what came; a side with no
// counterpart is a striped gap, so the two stay aligned row for row.
const paneClass = (line: number | null, row: StreamRow, changed: 'del' | 'add'): string => {
  if (line === null) return 'ghost'
  return row.status === 'same' ? '' : changed
}
</script>

<template>
  <div class="stream-viewer">
    <StreamedMarker :summary="summary" :is-loading="isLoading" />
    <PaneLabels :store="store" />

    <div v-if="message !== null" class="stream-empty">{{ message }}</div>
    <div v-else-if="isLoading" class="stream-empty">{{ $t('streamedDiffViewer.indexing') }}</div>
    <template v-else>
      <div v-if="isIdentical" class="identical-row">
        <AppIcon name="check" class="ok" />
        <span>{{ $t('streamedDiffViewer.noDifferencesBothSidesAre') }}</span>
      </div>

      <div ref="box" class="stream-rows">
        <div class="stream-spacer" :style="{ height: `${view.padTop}px` }"></div>
        <div v-for="(row, place) in rows" :key="view.start + place" class="srow" :style="rowStyle">
          <span class="ln">{{ lineLabel(row.leftLine) }}</span>
          <span class="txt" :class="paneClass(row.leftLine, row, 'del')">{{ row.leftText }}</span>
          <span class="ln mid">{{ lineLabel(row.rightLine) }}</span>
          <span class="txt" :class="paneClass(row.rightLine, row, 'add')">{{ row.rightText }}</span>
        </div>
        <div class="stream-spacer" :style="{ height: `${view.padBottom}px` }"></div>
      </div>

      <div class="status-band">
        <span>
          {{ $t('streamedDiffViewer.lines') }}
          <span class="add">{{ $t('count.added', summary?.additions ?? 0) }}</span> ·
          <span class="del">{{ $t('count.removed', summary?.deletions ?? 0) }}</span>
        </span>
        <span>{{ $t('count.rows', total.toLocaleString()) }}</span>
        <span v-if="summary?.isApproximate" class="capped">
          {{ $t('streamedDiffViewer.bestFit') }}
        </span>
        <span class="band-end">
          {{
            $t('streamedDiffViewer.lineCounts', {
              left: (summary?.leftLines ?? 0).toLocaleString(),
              right: (summary?.rightLines ?? 0).toLocaleString()
            })
          }}
        </span>
      </div>
    </template>
  </div>
</template>

<style scoped src="../Styles/StreamedDiffViewer.css"></style>

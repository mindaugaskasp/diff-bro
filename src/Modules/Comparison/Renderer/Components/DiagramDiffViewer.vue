<script setup lang="ts">
import { computed, ref } from 'vue'
import { presentOf } from '../../../../Shared/Kernel/presentOf'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { GraphStatus } from '../../Domain/Diagram/Graph'
import { naturalWidthOf } from '../../Domain/Diagram/naturalWidthOf'
import { useDiagramDiff } from '../Diagram/useDiagramDiff'
import { useZoomPan } from '../Diagram/useZoomPan'
import type { ViewerDesk } from '../Viewer/ViewerDesk'
import DiagramChangeRegister from './DiagramChangeRegister.vue'
import MermaidDiagram from './MermaidDiagram.vue'
import PaneLabels from './PaneLabels.vue'

// Two diagrams compared as a picture: one drawing of both revisions, or
// each on its own side by side, with what changed listed beside it.
const props = defineProps<{ desk: ViewerDesk }>()
const store = props.desk.comparison()
const diagrams = props.desk.diagrams
const { source, beforeSource, afterSource, error, full, hiddenCount, type } = useDiagramDiff(
  store,
  diagrams.model
)
// The same pan and zoom as the diagram viewer: a large map is unreadable
// fitted to a pane.
const { scale, offsetX, offsetY, percent, zoom, fit, onWheel, onDown, onMove, onUp } = useZoomPan()
const stage = ref<HTMLElement | null>(null)

interface Marked {
  readonly status: GraphStatus
}
const changedOf = <TRow extends Marked>(rows: readonly TRow[] | undefined): TRow[] =>
  (rows ?? []).filter((row) => row.status !== 'same')
const tally = (rows: readonly Marked[], status: GraphStatus): number =>
  rows.filter((row) => row.status === status).length

// A drawing is given the width its layout asked for, so it is read at its
// own size and the stage scrolls.
function sizeToNatural(): void {
  for (const svg of presentOf(stage.value, 'the diagram stage').querySelectorAll('svg')) {
    const width = naturalWidthOf(svg.getAttribute('viewBox'))
    if (width !== null) {
      Object.assign(svg.style, { width: `${width.toString()}px`, maxWidth: 'none', height: 'auto' })
    }
  }
}
const zoomStyle = computed(() => ({
  transform: `translate(${offsetX.value.toString()}px, ${offsetY.value.toString()}px) scale(${scale.value.toString()})`,
  transformOrigin: 'top center'
}))
const nodeRows = computed(() => changedOf(full.value?.nodes))
const edgeRows = computed(() => changedOf(full.value?.edges))
const hasRegister = computed(() => nodeRows.value.length > 0 || edgeRows.value.length > 0)
// Closed until asked for: the picture is what a diagram comparison is
// for, and the band below already says what changed in words.
const isRegisterShown = ref(false)
const registerLabelKey = computed(() =>
  isRegisterShown.value
    ? 'diagramDiffViewer.hideTheChangeList'
    : 'diagramDiffViewer.showTheChangeList'
)
</script>

<template>
  <div class="dgv">
    <div class="dg-legend">
      <span class="lg add"><span class="lgchip">+</span>{{ $t('legend.added') }}</span>
      <span class="lg del"><span class="lgchip">−</span>{{ $t('legend.removed') }}</span>
      <span class="lg chg"><span class="lgchip">±</span>{{ $t('legend.changed') }}</span>
      <span class="lg same"><span class="lgchip">·</span>{{ $t('legend.unchanged') }}</span>
      <span class="lg-right">
        <button
          class="dg-zbtn"
          :data-tip="$t('diagramDiffViewer.zoomOut')"
          :aria-label="$t('diagramDiffViewer.zoomOut')"
          @click="zoom(1 / 1.2)"
        >
          <AppIcon name="minus" />
        </button>
        <button class="dg-pct" :data-tip="$t('diagramDiffViewer.resetToFit')" @click="fit">
          {{ percent }}%
        </button>
        <button
          class="dg-zbtn"
          :data-tip="$t('diagramDiffViewer.zoomIn')"
          :aria-label="$t('diagramDiffViewer.zoomIn')"
          @click="zoom(1.2)"
        >
          <AppIcon name="plus" />
        </button>
        <button
          v-if="hasRegister"
          class="dg-zbtn"
          :data-tip="$t(registerLabelKey)"
          :aria-label="$t(registerLabelKey)"
          :aria-pressed="isRegisterShown"
          @click="isRegisterShown = !isRegisterShown"
        >
          <AppIcon name="list" />
        </button>
        <span class="dg-type">{{ type }}</span>
      </span>
    </div>

    <PaneLabels :store="store" />
    <div class="dg-body">
      <div
        ref="stage"
        class="dg-stage"
        :class="{ split: store.renderSideBySide }"
        @wheel="onWheel"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
      >
        <p v-if="error !== ''" class="dg-error">{{ error }}</p>
        <div v-else class="dg-zoom" :style="zoomStyle">
          <template v-if="store.renderSideBySide">
            <div class="dg-pane">
              <span class="dg-ttl">{{ $t('legend.before') }}</span>
              <MermaidDiagram
                :desk="diagrams"
                :code="beforeSource"
                :debounce="0"
                @rendered="sizeToNatural"
              />
            </div>
            <div class="dg-pane">
              <span class="dg-ttl">{{ $t('legend.after') }}</span>
              <MermaidDiagram
                :desk="diagrams"
                :code="afterSource"
                :debounce="0"
                @rendered="sizeToNatural"
              />
            </div>
          </template>
          <MermaidDiagram
            v-else
            :desk="diagrams"
            :code="source"
            :debounce="0"
            @rendered="sizeToNatural"
          />
        </div>
      </div>
      <DiagramChangeRegister
        v-if="hasRegister && isRegisterShown"
        :nodes="nodeRows"
        :edges="edgeRows"
      />
    </div>

    <div class="status-band">
      <span v-if="full">
        {{ $t('diagramDiffViewer.nodes') }}
        <span class="add">{{ $t('count.added', tally(full.nodes, 'added')) }}</span> ·
        <span class="chg">{{
          $t('count.changed', tally(full.nodes, 'changed') + tally(full.nodes, 'renamed'))
        }}</span>
        ·
        <span class="del">{{ $t('count.removed', tally(full.nodes, 'removed')) }}</span>
      </span>
      <span v-if="full">
        {{ $t('diagramDiffViewer.edges') }}
        <span class="add">{{ $t('count.added', tally(full.edges, 'added')) }}</span> ·
        <span class="del">{{ $t('count.removed', tally(full.edges, 'removed')) }}</span>
      </span>
      <span class="band-end">
        <span
          v-if="store.renderSideBySide && error === ''"
          class="dg-drift"
          :data-tip="$t('diagramDiffViewer.alignedAtTheFirstNode')"
        >
          {{ $t('diagramDiffViewer.laidOutApart') }}
        </span>
        <span v-if="hiddenCount > 0" class="dg-hidden">{{
          $t('count.unchangedHidden', hiddenCount)
        }}</span>
      </span>
    </div>
  </div>
</template>

<style scoped src="../Styles/DiagramDiffViewer.css"></style>

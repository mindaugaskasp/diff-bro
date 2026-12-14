<script setup lang="ts">
import { ref } from 'vue'
import { presentOf } from '../../../../Shared/Kernel/presentOf'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { DIAGRAM_THEME_OPTIONS } from '../../Domain/Diagram/diagramThemeOptions'
import type { DiagramDesk } from '../Diagram/DiagramDesk'
import { usePreviewResize } from '../Resize/usePreviewResize'
import { useZoomPan } from '../Diagram/useZoomPan'
import MermaidDiagram from './MermaidDiagram.vue'

// The live preview of a diagram under the snippet editor, with a button
// that opens it in the full viewer.
const props = withDefaults(defineProps<{ desk: DiagramDesk; code?: string }>(), { code: '' })
const emit = defineEmits<{ expand: [theme: string] }>()

// For this editing session only: a ground picked to read one diagram on
// says nothing of the next.
const diagramTheme = ref('auto')
// Whatever clips the diagram wears the paper.
const paper = ref('')
const root = ref<HTMLElement | null>(null)
const size = usePreviewResize(
  () => presentOf(root.value?.parentElement, 'the column the preview sits in').clientHeight,
  props.desk.persistence
)
const { scale, offsetX, offsetY, percent, zoom, fit, onWheel, onDown, onMove, onUp } = useZoomPan()
</script>

<template>
  <div ref="root" class="mmd-preview" :class="{ resizing: size.isResizing.value }">
    <div
      class="mmd-grip"
      role="separator"
      aria-orientation="horizontal"
      :aria-label="$t('mermaidPreview.dragToResize')"
      :data-tip="$t('mermaidPreview.dragToResizeTip')"
      @pointerdown="size.start"
      @dblclick="size.reset"
    ></div>
    <div class="mmd-card">
      <div class="mmd-preview-head">
        <span>{{ $t('mermaidPreview.diagramPreview') }}</span>
        <SegmentedControl
          :label="$t('mermaidPreview.theme')"
          :picked="diagramTheme"
          :options="DIAGRAM_THEME_OPTIONS"
          @update:picked="diagramTheme = $event"
        />
        <div class="mmd-tools">
          <button
            type="button"
            class="btn btn-sm btn-icon"
            :data-tip="$t('mermaidViewerDialog.zoomOut')"
            :aria-label="$t('mermaidViewerDialog.zoomOut')"
            @click="zoom(1 / 1.2)"
          >
            <AppIcon name="minus" />
          </button>
          <button
            type="button"
            class="btn btn-sm mmd-pct"
            :data-tip="$t('mermaidPreview.resetZoom')"
            @click="fit"
          >
            {{ percent }}%
          </button>
          <button
            type="button"
            class="btn btn-sm btn-icon"
            :data-tip="$t('mermaidViewerDialog.zoomIn')"
            :aria-label="$t('mermaidViewerDialog.zoomIn')"
            @click="zoom(1.2)"
          >
            <AppIcon name="plus" />
          </button>
          <button
            type="button"
            class="btn btn-sm"
            :disabled="code.trim() === ''"
            :data-tip="$t('mermaidPreview.openTheFullResizableDiagram')"
            @click="emit('expand', diagramTheme)"
          >
            <AppIcon name="expand" /> {{ $t('mermaidPreview.expand') }}
          </button>
        </div>
      </div>
      <div
        class="mmd-preview-body"
        :data-paper="paper === '' ? null : paper"
        :style="{ height: `${size.height.value}px` }"
        @wheel="onWheel"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointerleave="onUp"
      >
        <div
          class="transform"
          :style="{ transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale})` }"
        >
          <MermaidDiagram :desk="desk" :code="code" :theme="diagramTheme" @paper="paper = $event" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="../Styles/MermaidPreview.css"></style>

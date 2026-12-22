<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { useBackdropClose } from '../../../../Shared/Ui/Dialog/useBackdropClose'
import { DIAGRAM_THEME_OPTIONS } from '../../Domain/Diagram/diagramThemeOptions'
import type { DiagramDesk } from '../Diagram/DiagramDesk'
import { useResizable } from '../Resize/useResizable'
import { useViewerKeys } from '../Diagram/useViewerKeys'
import { useZoomPan } from '../Diagram/useZoomPan'
import MermaidDiagram from './MermaidDiagram.vue'

interface DiagramView {
  readonly name?: string | null
  readonly code: string
  readonly theme?: string | null
}

// A diagram in a panel of its own: zoomed, panned, resized from any
// corner, or filling the window. It fills it when the window goes full
// screen.
const props = defineProps<{ desk: DiagramDesk; view: DiagramView }>()
const emit = defineEmits<{ close: [] }>()

// A view opened from the library carries no ground, or an empty one.
const themeOf = (view: DiagramView): string => {
  const theme = view.theme ?? ''
  return theme === '' ? 'auto' : theme
}
// A choice about the diagram in view, not a preference: auto unless the
// preview carried a ground over.
const diagramTheme = ref(themeOf(props.view))
watch(
  () => props.view,
  (view) => {
    diagramTheme.value = themeOf(view)
  }
)
// The stage wears the paper and not the box that moves inside it: the
// stage is what clips, so its ground is the one that survives a pan.
const paper = ref('')
const title = computed(() => {
  const name = props.view.name ?? ''
  return name === '' ? t('mermaidViewerDialog.diagram') : name
})
const DEFAULT_SIZE = { width: 880, height: 620 }
const CORNERS = ['nw', 'ne', 'sw', 'se'] as const
const { rect, setCentered, beginResize } = useResizable({ min: { width: 360, height: 260 } })
const { transform, isPanning, percent, zoom, fit, onWheel, onDown, onMove, onUp } = useZoomPan()
const isMaxed = ref(false)
const panel = ref<HTMLElement | null>(null)
const pixels = (length: number): string => `${length.toString()}px`
const panelStyle = computed(() => ({
  left: pixels(rect.left),
  top: pixels(rect.top),
  width: pixels(rect.width),
  height: pixels(rect.height)
}))

function fitPanel(): void {
  const [width, height] = [window.innerWidth, window.innerHeight]
  if (isMaxed.value) setCentered(width * 0.92, height * 0.92)
  else
    setCentered(
      Math.min(DEFAULT_SIZE.width, width * 0.9),
      Math.min(DEFAULT_SIZE.height, height * 0.82)
    )
}
function fillWindow(isFilled: boolean): void {
  isMaxed.value = isFilled
  fitPanel()
}
// A drag by hand ends the filling, so the button offers to fill again.
function startResize(corner: (typeof CORNERS)[number], pointer: PointerEvent): void {
  isMaxed.value = false
  beginResize(corner, pointer)
}
const close = (): void => {
  emit('close')
}
// A press on the backdrop closes, but not a resize let go of there.
const backdrop = useBackdropClose(close)
useViewerKeys(panel, close)
// A filled panel keeps filling the window as it is resized.
const onWindowResize = (): void => {
  if (isMaxed.value) fitPanel()
}
// Only on the way in, so leaving full screen does not shrink a panel.
watch(props.desk.isFullScreen, (isFull) => {
  if (isFull) fillWindow(true)
})
onMounted(() => {
  fillWindow(true)
  window.addEventListener('resize', onWindowResize)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onWindowResize)
})
</script>

<template>
  <div class="viewer-backdrop" @pointerdown="backdrop.onPointerDown" @click="backdrop.onClick">
    <div
      ref="panel"
      class="panel"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :aria-label="title"
      :style="panelStyle"
    >
      <div class="head">
        <span class="title">{{ title }}</span>
        <div class="tools">
          <button
            class="tbtn"
            :data-tip="$t('mermaidViewerDialog.zoomOut')"
            :aria-label="$t('mermaidViewerDialog.zoomOut')"
            @click="zoom(1 / 1.2)"
          >
            <AppIcon name="minus" />
          </button>
          <button
            type="button"
            class="pct"
            :aria-label="$t('mermaidViewerDialog.percentFit', { percent })"
            @click="fit"
          >
            {{ percent }}%
          </button>
          <button
            class="tbtn"
            :data-tip="$t('mermaidViewerDialog.zoomIn')"
            :aria-label="$t('mermaidViewerDialog.zoomIn')"
            @click="zoom(1.2)"
          >
            <AppIcon name="plus" />
          </button>
          <button
            class="tbtn wide"
            :data-tip="$t('mermaidViewerDialog.scaleTheDiagramToFit')"
            @click="fit"
          >
            {{ $t('mermaidViewerDialog.fit') }}
          </button>
          <SegmentedControl
            is-compact
            :label="$t('mermaidViewerDialog.theme')"
            :picked="diagramTheme"
            :options="DIAGRAM_THEME_OPTIONS"
            @update:picked="diagramTheme = $event"
          />
          <button
            class="tbtn"
            :data-tip="
              isMaxed
                ? $t('mermaidViewerDialog.restoreThePreviousSize')
                : $t('mermaidViewerDialog.fillTheWindow')
            "
            :aria-label="
              isMaxed ? $t('mermaidViewerDialog.restoreSize') : $t('mermaidViewerDialog.maximize')
            "
            @click="fillWindow(!isMaxed)"
          >
            <AppIcon :name="isMaxed ? 'restore' : 'maximize'" />
          </button>
          <button
            class="tbtn close"
            :data-tip="$t('mermaidViewerDialog.closeTheViewerEsc')"
            :aria-label="$t('common.close')"
            @click="close"
          >
            <AppIcon name="x" />
          </button>
        </div>
      </div>
      <div
        class="stage"
        :data-paper="paper === '' ? null : paper"
        @wheel="onWheel"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointerleave="onUp"
      >
        <div class="transform" :class="{ panning: isPanning }" :style="{ transform }">
          <MermaidDiagram
            :desk="desk"
            :code="view.code"
            :debounce="0"
            :theme="diagramTheme"
            @paper="paper = $event"
          />
        </div>
      </div>
      <div class="foot">
        <span class="hint">{{ $t('mermaidViewerDialog.dragToPanCtrlScroll') }}</span>
        <span class="resize-hint">{{ $t('mermaidViewerDialog.dragAnyCornerToResize') }}</span>
      </div>
      <span
        v-for="corner in CORNERS"
        :key="corner"
        class="resize-handle"
        :class="corner"
        @pointerdown="startResize(corner, $event)"
      />
    </div>
  </div>
</template>

<style scoped src="../Styles/MermaidViewerDialog.css"></style>

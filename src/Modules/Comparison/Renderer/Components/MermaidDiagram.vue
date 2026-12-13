<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { diagramFault } from '../../Domain/Diagram/diagramFault'
import { diagramPaperFor } from '../../Domain/Diagram/diagramPaperFor'
import { effectiveDiagramMode } from '../../Domain/Diagram/effectiveDiagramMode'
import type { DiagramDesk } from '../Diagram/DiagramDesk'

// A Mermaid source, drawn. The drawing is adopted as a node, never
// assigned as markup: Mermaid sanitised it at its strict security level.
const props = withDefaults(
  defineProps<{
    desk: DiagramDesk
    code?: string
    // Live typing wants a wait; a viewer of a finished source passes none.
    debounce?: number
    // The ground for this one viewing: auto, light or dark. Never kept.
    theme?: string
  }>(),
  { code: '', debounce: 250, theme: '' }
)
const emit = defineEmits<{ rendered: []; error: [message: string]; paper: [paper: string] }>()

const host = ref<HTMLElement | null>(null)
const error = ref('')
const isLoading = ref(false)
const mode = computed(() =>
  effectiveDiagramMode(props.desk.isDarkApp(), props.theme === '' ? 'auto' : props.theme)
)
// The mode the drawing on screen was made for, which lags the mode asked
// for by one drawing. The paper follows this one, or the old drawing would
// sit on the new sheet until the next one lands.
const painted = ref(mode.value)
const paper = computed(() => diagramPaperFor(props.desk.isDarkApp(), painted.value))
// The paper belongs to whatever clips the diagram, so the host is told.
watch(
  paper,
  (sheet) => {
    emit('paper', sheet)
  },
  { immediate: true }
)

// Only the newest drawing may land: a fast edit can outrun an older one.
let drawings = 0

function showNothing(): void {
  host.value?.replaceChildren()
  error.value = ''
  painted.value = mode.value
}

function adopt(svg: string): void {
  const drawn = new DOMParser().parseFromString(svg, 'text/html').body.querySelector('svg')
  if (!drawn) throw new Error(t('mermaidDiagram.noDiagramProduced'))
  // The stylesheet owns the size, so the drawing scales to fit.
  drawn.removeAttribute('width')
  drawn.removeAttribute('height')
  host.value?.replaceChildren(document.importNode(drawn, true))
  painted.value = mode.value
  error.value = ''
  emit('rendered')
}

function showFault(fault: unknown): void {
  host.value?.replaceChildren()
  error.value = diagramFault(fault, t('mermaidDiagram.renderFailed'))
  emit('error', error.value)
}

async function draw(): Promise<void> {
  const code = props.code.trim()
  if (code === '') {
    showNothing()
    return
  }
  drawings += 1
  const mine = drawings
  isLoading.value = true
  try {
    const svg = await props.desk.draw(code, mode.value)
    if (mine === drawings) adopt(svg)
  } catch (fault) {
    if (mine === drawings) showFault(fault)
  }
  if (mine === drawings) isLoading.value = false
}

let timer: ReturnType<typeof setTimeout> | undefined
// By the resolved mode: a pinned diagram is not redrawn on a theme change.
watch(
  () => [props.code, mode.value],
  () => {
    clearTimeout(timer)
    timer = setTimeout(() => void draw(), props.debounce)
  },
  { immediate: true }
)
onBeforeUnmount(() => {
  clearTimeout(timer)
})
</script>

<template>
  <div class="mermaid-diagram">
    <div
      ref="host"
      class="host"
      :class="{ hidden: error !== '' }"
      :data-paper="paper === '' ? null : paper"
    ></div>
    <p v-if="error !== ''" class="err">
      <span class="err-title">{{ $t('mermaidDiagram.diagramError') }}</span>
      <span class="err-msg">{{ error }}</span>
    </p>
    <span v-if="isLoading" class="loading">{{ $t('mermaidDiagram.rendering') }}</span>
  </div>
</template>

<style scoped src="../Styles/MermaidDiagram.css"></style>

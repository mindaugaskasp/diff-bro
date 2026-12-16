<script setup lang="ts">
import { computed } from 'vue'
import { editorViews as EditorViews } from '../Editor/editorViews'
import StartSurface from './ComparisonStartSurface.vue'
import { outletOf } from './outletOf'
import PasteInput from './PasteInput.vue'
import { useDiffStore } from './useDiffStore'
import { useKeptTextViewer } from './useKeptTextViewer'
import { useMergeStore } from '../Merge/useMergeStore'
import WaitingForSecond from './WaitingForSecond.vue'

const props = defineProps<{ isSnippetInFront: boolean }>()

const store = useDiffStore()
const merge = useMergeStore()
const isTextKept = useKeptTextViewer(() => props.isSnippetInFront)
const missingSide = computed(() => (store.left ? 'right' : 'left'))
const loadedSide = computed(() => store.left ?? store.right)
const outlet = computed(() =>
  outletOf({
    isTextKept: isTextKept.value,
    isSnippetInFront: props.isSnippetInFront,
    isMergeOpen: merge.isOpen,
    isPaste: store.mode === 'paste',
    isReady: store.isReady(),
    hasOneSide: loadedSide.value !== null,
    isReading: store.readingSide !== null
  })
)
const viewerKind = computed(() => (outlet.value === 'viewers' ? store.comparableKind() : 'text'))
const waitingSide = computed(() => (outlet.value === 'waiting' ? loadedSide.value : null))
</script>

<template>
  <EditorViews.ComparisonViewers
    v-if="outlet === 'text'"
    kind="text"
    :is-shown="!isSnippetInFront"
  />
  <!-- Keyed by file: a second launch must re-seed, not keep stale decorations. -->
  <EditorViews.MergeView v-else-if="outlet === 'merge'" :key="merge.fileName" />
  <PasteInput v-else-if="outlet === 'paste'" />
  <EditorViews.ComparisonViewers v-else-if="outlet === 'viewers'" :kind="viewerKind" />
  <WaitingForSecond
    v-else-if="waitingSide"
    :name="waitingSide.name"
    :missing="missingSide"
    :comparable="store.leftComparable() || store.rightComparable()"
    @pick="store.pick(missingSide)"
  />
  <p v-else-if="outlet === 'reading'" class="pane-status">{{ $t('app.waiting.reading') }}</p>
  <StartSurface v-else-if="outlet === 'start'" />
</template>

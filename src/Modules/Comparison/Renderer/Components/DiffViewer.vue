<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { presentOf } from '../../../../Shared/Kernel/presentOf'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { Comparable } from '../../Domain/Adapter/ComparisonAdapter'
import { diffLineStats } from '../../Domain/Toolbar/diffLineStats'
import type { DiffEditor, EditorSide, EditorView } from '../Viewer/DiffEditor'
import { useChangeSteps } from '../Viewer/useChangeSteps'
import type { ViewerDesk } from '../Viewer/ViewerDesk'
import PaneLabels from './PaneLabels.vue'

// Two texts in the diff editor. Searching a pane is the editor's own find
// widget, which is already a pane's own and closed until asked for.
// Hidden, not unmounted, while a snippet tab is in front: building a large
// diff again cost the switch back.
const props = withDefaults(defineProps<{ desk: ViewerDesk; isShown?: boolean }>(), {
  isShown: true
})
const store = props.desk.comparison()
const workbench = props.desk.diffWorkbench()
const host = ref<HTMLElement | null>(null)
let editor: DiffEditor | null = null
const steps = useChangeSteps()
const { count: changeCount, place: changePlace } = steps

const textOf = (held: unknown): string => (typeof held === 'string' ? held : '')
const sideOf = (comparable: Comparable): EditorSide => ({
  text: textOf(comparable['text']),
  language: textOf(comparable['language'])
})
const viewNow = (): EditorView => ({
  isSideBySide: store.renderSideBySide,
  shouldIgnoreTrimWhitespace: store.ignoreTrimWhitespace
})

function showSides(): void {
  const [left, right] = [store.leftComparable(), store.rightComparable()]
  if (left && right) editor?.show(sideOf(left), sideOf(right))
}

onMounted(() => {
  editor = workbench.open(presentOf(host.value, 'the diff editor host'), viewNow())
  steps.follow(editor)
  editor.onDiff((changes) => {
    steps.show(changes)
    const stats = diffLineStats(changes)
    store.showStats(stats)
    // The editor reports once before it has compared anything: that is no
    // diff to count, to call identical, or to take a picture of.
    if (stats) store.markDrawn()
  })
  showSides()
})
watch(() => [store.left, store.right], showSides)
watch(viewNow, (view) => editor?.setView(view))
watch(
  () => props.isShown,
  (isShown) => editor?.setShown(isShown)
)
watch(
  () => store.changeStep,
  (asked) => {
    if (asked && props.isShown) steps.step(asked.delta)
  }
)
onBeforeUnmount(() => editor?.dispose())
</script>

<template>
  <div class="diff-viewer">
    <!-- Identical sides: a label over the panes says so. -->
    <div v-if="store.isIdentical()" class="identical-row">
      <AppIcon name="check" class="ok" />
      <span>{{ $t('diffViewer.noDifferencesBothSidesAre') }}</span>
    </div>
    <PaneLabels :store="store" />
    <div ref="host" class="diff-container"></div>
    <!-- The same band the diagram diff carries, in the same words: what changed
         reads alike whichever kind of comparison you are looking at. -->
    <div v-if="store.stats && !store.isIdentical()" class="status-band">
      <span>
        {{ $t('diffViewer.lines') }}
        <span class="add">{{ $t('count.added', store.stats.additions) }}</span> ·
        <span class="del">{{ $t('count.removed', store.stats.deletions) }}</span>
      </span>
      <slot name="origin" />
      <span v-if="changeCount > 0" class="band-end change-steps">
        <button
          class="btn btn-square change-step"
          :data-tip="$t('diffViewer.previousChange')"
          :aria-label="$t('diffViewer.previousChange')"
          @click="steps.step(-1)"
        >
          <AppIcon name="chevron-up" />
        </button>
        <span class="change-place">{{
          $t('diffViewer.changePlace', { n: changePlace, total: changeCount })
        }}</span>
        <button
          class="btn btn-square change-step"
          :data-tip="$t('diffViewer.nextChange')"
          :aria-label="$t('diffViewer.nextChange')"
          @click="steps.step(1)"
        >
          <AppIcon name="chevron-down" />
        </button>
      </span>
    </div>
  </div>
</template>

<style scoped src="../Styles/DiffViewer.css"></style>
<!-- Global (unscoped): Monaco owns the DOM these rules target. -->
<style src="../Styles/DiffViewer.global.css"></style>

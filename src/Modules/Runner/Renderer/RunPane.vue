<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { t } from '../../../Shared/Ui/Locale/t'
import { useCopyFeedback } from '../../../Shared/Ui/Control/useCopyFeedback'
import { LANGUAGE_LABEL_KEYS } from '../Domain/Language/languageLabelKeys'
import { runDetails } from '../Domain/Report/runDetails'
import type { RunState } from '../Domain/Report/RunState'
import type { SnippetRun } from './useSnippetRun'

const props = defineProps<{
  tabKey: string
  snippetRun: SnippetRun
  zoom: number
  zoomLabel: string
}>()
const emit = defineEmits<{ zoom: [direction: number] }>()

const STATE_KEYS: Readonly<Record<RunState['state'], string>> = {
  running: 'runner.pane.running',
  finished: 'runner.pane.finished',
  failed: 'runner.pane.failed',
  stopped: 'runner.pane.stopped'
}
const SECOND_MS = 1000
// Follows the output, unless you have scrolled up to read it.
const FOLLOW_SLACK_PX = 24

const { store } = props.snippetRun
const run = computed(() => store.runFor(props.tabKey))
const isRunning = computed(() => run.value?.state === 'running')
const stateIcon = computed(() => (run.value?.state === 'failed' ? 'alert' : 'check'))

const elapsed = ref(0)
let clock: ReturnType<typeof setInterval> | undefined
watch(
  isRunning,
  (isGoing) => {
    clearInterval(clock)
    elapsed.value = 0
    if (isGoing) clock = setInterval(() => (elapsed.value += 1), SECOND_MS)
  },
  { immediate: true }
)
onBeforeUnmount(() => {
  clearInterval(clock)
})

function nameOf({ language, version }: RunState): string {
  return [t(LANGUAGE_LABEL_KEYS[language]), version].filter(Boolean).join(' ')
}
function detailsOf(shown: RunState): string {
  const told = runDetails(shown, elapsed.value).map(({ key, params }) => t(key, params))
  return [nameOf(shown), ...told].join(' · ')
}

const out = shallowRef<HTMLElement | null>(null)
const keepOut = (element: unknown): void => {
  out.value = element instanceof HTMLElement ? element : null
}
watch(
  () => run.value?.blocks.reduce((chars, block) => chars + block.text.length, 0),
  () => {
    const pane = out.value
    if (!pane || pane.scrollHeight - pane.scrollTop - pane.clientHeight > FOLLOW_SLACK_PX) return
    void nextTick(() => (pane.scrollTop = pane.scrollHeight))
  }
)

const { copied, flash } = useCopyFeedback()
async function copy(): Promise<void> {
  const answer = await props.snippetRun.copyText(store.outputText(props.tabKey))
  if (answer.ok) flash()
}
const keepAsSnippet = (): void => {
  props.snippetRun.keepAsSnippet(store.outputText(props.tabKey))
}
</script>

<template>
  <section
    v-if="run"
    class="run-pane"
    :style="{ '--run-zoom': zoom }"
    :aria-label="$t('runner.pane.output')"
  >
    <div class="run-head band">
      <span class="run-state" :class="run.state">
        <i v-if="isRunning" class="run-spin" />
        <AppIcon v-else :name="stateIcon" />
        {{ $t(STATE_KEYS[run.state]) }}
      </span>
      <span class="run-details">{{ detailsOf(run) }}</span>
      <span class="run-gap" />
      <span class="run-zoom">
        <button
          type="button"
          class="btn btn-sm btn-square"
          :aria-label="$t('editorText.zoomOut')"
          :data-tip="$t('editorText.zoomOut')"
          @click="emit('zoom', -1)"
        >
          <AppIcon name="minus" />
        </button>
        <button
          type="button"
          class="btn btn-sm run-zoom-level"
          :aria-label="$t('statusBar.resetZoom', { mod: MOD })"
          :data-tip="$t('statusBar.resetZoom', { mod: MOD })"
          @click="emit('zoom', 0)"
        >
          {{ zoomLabel }}
        </button>
        <button
          type="button"
          class="btn btn-sm btn-square"
          :aria-label="$t('editorText.zoomIn')"
          :data-tip="$t('editorText.zoomIn')"
          @click="emit('zoom', 1)"
        >
          <AppIcon name="plus" />
        </button>
      </span>
      <template v-if="!isRunning">
        <button type="button" class="btn btn-sm" @click="keepAsSnippet">
          {{ $t('textToolDialog.saveAsSnippet') }}
        </button>
        <button
          type="button"
          class="btn btn-sm btn-square"
          :aria-label="$t('runner.pane.runAgain')"
          :data-tip="$t('runner.pane.runAgain')"
          @click="snippetRun.runAgain()"
        >
          <AppIcon name="refresh" />
        </button>
        <button
          type="button"
          class="btn btn-sm btn-square"
          :aria-label="$t('runner.pane.copyOutput')"
          :data-tip="$t('runner.pane.copyOutput')"
          @click="copy"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" />
        </button>
        <button
          type="button"
          class="btn btn-sm btn-square"
          :aria-label="$t('runner.pane.clear')"
          :data-tip="$t('runner.pane.clear')"
          @click="store.clear(tabKey)"
        >
          <AppIcon name="clear" />
        </button>
      </template>
      <button
        type="button"
        class="btn btn-sm btn-square"
        :aria-label="$t('common.close')"
        :data-tip="$t('common.close')"
        @click="store.close(tabKey)"
      >
        <AppIcon name="x" />
      </button>
    </div>
    <pre
      :ref="keepOut"
      class="run-out"
      tabindex="0"
    ><template v-for="(block, i) in run.blocks" :key="i"
      ><span :class="{ 'run-err': block.stream === 'err' }">{{ block.text }}</span></template></pre>
  </section>
</template>

<style scoped src="./Styles/RunPane.css"></style>

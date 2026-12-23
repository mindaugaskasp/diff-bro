<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { miniLines } from '../../../../Shared/Ui/Highlight/miniLines'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { faultMessage } from '../../../../Shared/Kernel/faultMessage'
import { jsonPath } from '../../Domain/Json/jsonPath'
import { sortDeep } from '../../Domain/Json/sortDeep'
import { type JsonMode, stringifyJson } from '../../Domain/Json/stringifyJson'
import HighlightedTextarea from './HighlightedTextarea.vue'
import JsonTree from './JsonTree.vue'
import { offerToolOutput } from '../ToolPanel/offerToolOutput'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'
import { useJsonView } from './useJsonView'
import { useSettledText } from './useSettledText'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

interface Parsed {
  readonly hasTree: boolean
  readonly tree?: unknown
  readonly error?: string
}

interface Filtered {
  readonly hasTree: boolean
  readonly tree?: unknown
  readonly count?: number
  readonly filterError?: string
}

// A computed: a t() resolved once at setup would freeze the startup locale.
const modes = computed<{ id: JsonMode; label: string }[]>(() => [
  { id: 'pretty', label: t('toolJson.pretty') },
  { id: 'minify', label: t('toolJson.minify') },
  { id: 'sort', label: t('toolJson.sortKeys') }
])
const input = useToolDraft('json.input')
const settledInput = useSettledText(input)
const mode = ref<JsonMode>('pretty')
const filter = ref('')

function parsedOf(text: string): Parsed {
  if (text === '') return { hasTree: false }
  try {
    const tree: unknown = JSON.parse(text)
    return { hasTree: true, tree }
  } catch (fault) {
    return { hasTree: false, error: faultMessage(fault) }
  }
}

function filteredOf(tree: unknown, path: string): Filtered {
  if (path === '') return { hasTree: true, tree }
  const found = jsonPath(tree, path)
  if ('error' in found) return { hasTree: false, filterError: found.error }
  const [only] = found.matches
  return {
    hasTree: true,
    tree: found.matches.length === 1 ? only : found.matches,
    count: found.matches.length
  }
}

const parsed = computed(() => parsedOf(settledInput.value.trim()))
const filtered = computed<Filtered>(() =>
  parsed.value.hasTree ? filteredOf(parsed.value.tree, filter.value.trim()) : { hasTree: false }
)
const fault = computed(() => parsed.value.error ?? filtered.value.filterError)
const { view, views, isTreeShown } = useJsonView(() => filtered.value.hasTree)
const shaped = computed(() =>
  filtered.value.hasTree ? stringifyJson(filtered.value.tree, mode.value) : ''
)
// Colouring every line of a long result put a node on the page per token.
const MAX_COLOURED_LINES = 2000
const isShapedPlain = computed(() => shaped.value.split('\n').length > MAX_COLOURED_LINES)
const shapedLines = computed(() => miniLines(shaped.value, 'json'))
const shownTree = computed(() =>
  mode.value === 'sort' && filtered.value.hasTree
    ? sortDeep(filtered.value.tree)
    : filtered.value.tree
)

const { copied, copy } = useCopy((text) => props.copyText(text))

offerToolOutput(
  () => shaped.value,
  () => 'json'
)
</script>

<template>
  <div class="tjs tool-panel" :class="{ compact: isCompact }">
    <HighlightedTextarea
      v-model="input"
      class="tjs-in-field tool-box"
      language="json"
      :placeholder="$t('toolJson.pasteJSON')"
      :label="$t('toolJson.jSON')"
    />

    <div class="tjs-ctrls">
      <SegmentedControl v-model:picked="mode" :options="modes" />
      <input
        v-model="filter"
        class="tjs-filter tool-field tool-field--line"
        :placeholder="$t('toolJson.pathJSONPath')"
        spellcheck="false"
        :aria-label="$t('toolJson.jSONPathFilter')"
      />
    </div>

    <div class="tjs-block tool-block tool-box tool-box--titled">
      <div class="tjs-bh tool-head">
        <span class="tjs-title">{{ $t('toolJson.result') }}</span>
        <SegmentedControl v-model:picked="view" :options="views" is-compact />
        <span class="tjs-count tool-count">{{
          filtered.count === undefined ? '' : $t('count.matches', filtered.count)
        }}</span>
        <button
          class="btn btn-icon btn-icon-xs tjs-copy"
          :disabled="shaped === ''"
          :aria-label="$t('common.copy')"
          :data-tip="$t('common.copy')"
          @click="copy(shaped)"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" />
        </button>
      </div>
      <p v-if="fault" class="tjs-err tool-error">{{ fault }}</p>
      <div v-else-if="isTreeShown" class="tjs-tree"><JsonTree :tree="shownTree" /></div>
      <pre v-else-if="isShapedPlain" class="tjs-text tool-text">{{ shaped }}</pre>
      <!-- prettier-ignore — whitespace between these tags renders. -->
      <pre v-else class="tjs-text tool-text"><div
        v-for="(spans, i) in shapedLines"
        :key="i"
      ><span
        v-for="(span, j) in spans"
        :key="j"
        :class="span.role && `syn-${span.role}`"
      >{{ span.text }}</span></div></pre>
    </div>
  </div>
</template>

<style scoped src="./Styles/ToolJson.css"></style>

<script setup>
import { useToolDraft } from '../../../Modules/TextTools/renderer'
import { t } from '../i18n'
import { computed, ref } from 'vue'
import { stringifyJson, jsonPath, sortDeep } from '../../../Modules/TextTools/renderer'
import SegmentedControl from '../../../Shared/Ui/SegmentedControl.vue'
import JsonTree from './JsonTree.vue'
import HighlightedTextarea from './HighlightedTextarea.vue'
import { miniLines } from '../../../Shared/Ui/miniLines'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import { offerToolOutput } from '../../../Modules/TextTools/renderer'
import { useCopyFeedback } from '../../../Shared/Ui/useCopyFeedback'

defineProps({ compact: { type: Boolean, default: false } })

// A computed, not a const: a t() resolved once at setup freezes whatever
// locale the app started in — the same trap `utils/` is barred from entirely.
const modes = computed(() => [
  { id: 'pretty', label: t('toolJson.pretty') },
  { id: 'minify', label: t('toolJson.minify') },
  { id: 'sort', label: t('toolJson.sortKeys') }
])
const input = useToolDraft('json.input')
const mode = ref('pretty')
const filter = ref('')

const parsed = computed(() => {
  const text = input.value.trim()
  if (!text) return {}
  try {
    return { value: JSON.parse(text) }
  } catch (e) {
    return { error: e.message }
  }
})
const hasValue = computed(() => 'value' in parsed.value)
const filtered = computed(() => {
  if (!hasValue.value) return {}
  const f = filter.value.trim()
  if (!f) return { value: parsed.value.value }
  const r = jsonPath(parsed.value.value, f)
  if (r.error) return { filterError: r.error }
  return { value: r.matches.length === 1 ? r.matches[0] : r.matches, count: r.matches.length }
})
const shaped = computed(() =>
  'value' in filtered.value ? stringifyJson(filtered.value.value, mode.value) : ''
)
const shapedLines = computed(() => miniLines(shaped.value, 'json'))
const treeValue = computed(() =>
  mode.value === 'sort' && 'value' in filtered.value
    ? sortDeep(filtered.value.value)
    : filtered.value.value
)

const { copied, flash } = useCopyFeedback()
async function copy(text) {
  if (!text) return
  const res = await window.api.copyText(text)
  if (!res?.ok) return
  flash()
}

// Offer this panel's result to the dialog's Save-as-snippet action.
offerToolOutput(
  () => shaped.value ?? '',
  () => 'json'
)
</script>

<template>
  <div class="tjs" :class="{ compact }">
    <HighlightedTextarea
      v-model="input"
      class="tjs-in-field"
      language="json"
      :placeholder="$t('toolJson.pasteJSON')"
      :label="$t('toolJson.jSON')"
    />

    <p v-if="parsed.error" class="tjs-err">{{ parsed.error }}</p>

    <template v-else-if="hasValue">
      <div class="tjs-ctrls">
        <SegmentedControl v-model:picked="mode" :options="modes" />
        <input
          v-model="filter"
          class="tjs-filter"
          :placeholder="$t('toolJson.pathJSONPath')"
          spellcheck="false"
          :aria-label="$t('toolJson.jSONPathFilter')"
        />
      </div>

      <p v-if="filtered.filterError" class="tjs-err">{{ filtered.filterError }}</p>
      <template v-else>
        <div class="tjs-block">
          <div class="tjs-bh">
            <span>
              {{ $t('toolJson.result') }}
              <span v-if="filtered.count != null" class="tjs-count">
                · {{ $t('count.matches', filtered.count) }}
              </span>
            </span>
            <button
              class="tjs-copy"
              :aria-label="$t('common.copy')"
              :data-tip="$t('common.copy')"
              @click="copy(shaped)"
            >
              <AppIcon :name="copied ? 'check' : 'copy'" />
            </button>
          </div>
          <!-- prettier-ignore — whitespace between these tags renders. -->
          <pre class="tjs-text"><div
            v-for="(spans, i) in shapedLines"
            :key="i"
          ><span
            v-for="(span, j) in spans"
            :key="j"
            :class="span.role && `syn-${span.role}`"
          >{{ span.text }}</span></div></pre>
        </div>
        <div class="tjs-tree"><JsonTree :value="treeValue" /></div>
      </template>
    </template>
  </div>
</template>

<style scoped src="./styles/ToolJson.css"></style>

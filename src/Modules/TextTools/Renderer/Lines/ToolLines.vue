<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import type { FindMode } from '../../Domain/Lines/replaceText'
import { type LinesOutcome, transformLines } from '../../Domain/Lines/transformLines'
import { offerToolOutput } from '../ToolPanel/offerToolOutput'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

const MODES: { id: FindMode; label: string }[] = [
  { id: 'text', label: 'Text' },
  { id: 'word', label: 'Word' },
  { id: 'regex', label: 'Regex' }
]
const SORT_OPTS = [
  { id: 'none', label: 'Original' },
  { id: 'asc', label: 'A→Z' },
  { id: 'desc', label: 'Z→A' },
  { id: 'natural', label: 'Natural' }
]

const input = useToolDraft('lines.input')
const splitBy = ref('')
const shouldTrim = ref(false)
const shouldDropBlank = ref(false)
const shouldDedupe = ref(false)
const sort = ref('none')
const find = ref('')
const replace = ref('')
const mode = ref<FindMode>('text')
const isCaseInsensitive = ref(false)
const prefix = ref('')
const suffix = ref('')
const joiner = ref('')
const isPerLine = ref(true)

const transformed = computed(() =>
  transformLines(input.value, {
    splitBy: splitBy.value,
    shouldTrim: shouldTrim.value,
    shouldDropBlank: shouldDropBlank.value,
    shouldDedupe: shouldDedupe.value,
    sort: sort.value,
    find: find.value,
    replace: replace.value,
    mode: mode.value,
    isCaseInsensitive: isCaseInsensitive.value,
    prefix: prefix.value,
    suffix: suffix.value,
    separator: joiner.value + (isPerLine.value ? '\n' : '')
  })
)
const output = computed(() => ('output' in transformed.value ? transformed.value.output : ''))

const countOf = (count: number, word: string): string =>
  `${String(count)} ${word}${count === 1 ? '' : 's'}`

type LineCount = Extract<LinesOutcome, { count: unknown }>['count']

const summaryOf = (count: LineCount): string => {
  const dupes = count.dupes > 0 ? ` · ${countOf(count.dupes, 'dup')}` : ''
  const replaced = count.replaced > 0 ? ` · ${String(count.replaced)} replaced` : ''
  return `${String(count.in)} → ${countOf(count.out, 'line')}${dupes}${replaced}`
}

const { copied, copy } = useCopy((text) => props.copyText(text))

offerToolOutput(
  () => output.value,
  () => 'plaintext'
)
</script>

<template>
  <div class="tln tool-panel" :class="{ compact: isCompact }">
    <textarea
      v-model="input"
      class="tln-in tool-field tool-box"
      :placeholder="$t('toolLines.pasteLines')"
      spellcheck="false"
      :aria-label="$t('toolLines.lines')"
    ></textarea>

    <div class="tln-row tln-checks">
      <label class="tln-chk tool-check"
        ><input v-model="shouldTrim" type="checkbox" /> {{ $t('toolLines.trim') }}</label
      >
      <label class="tln-chk tool-check"
        ><input v-model="shouldDropBlank" type="checkbox" /> {{ $t('toolLines.dropBlanks') }}</label
      >
      <label class="tln-chk tool-check"
        ><input v-model="shouldDedupe" type="checkbox" /> {{ $t('toolLines.dedupe') }}</label
      >
      <SegmentedControl v-model:picked="sort" :label="$t('toolLines.sort')" :options="SORT_OPTS" />
    </div>

    <div class="tln-build">
      <input
        v-model="splitBy"
        class="tln-field tool-field tool-field--line tln-split"
        :placeholder="$t('toolLines.splitByEG')"
        :aria-label="$t('toolLines.splitBy')"
      />
      <input
        v-model="find"
        class="tln-field tool-field tool-field--line"
        :placeholder="$t('toolLines.find')"
        :aria-label="$t('toolLines.find')"
      />
      <input
        v-model="replace"
        class="tln-field tool-field tool-field--line"
        :placeholder="$t('toolLines.replaceWith')"
        :aria-label="$t('toolLines.replace')"
      />
      <SegmentedControl v-model:picked="mode" class="tln-modes" :options="MODES" />
      <label class="tln-chk tool-check">
        <input v-model="isCaseInsensitive" type="checkbox" /> {{ $t('toolLines.ignoreCase') }}
      </label>
      <input
        v-model="prefix"
        class="tln-field tool-field tool-field--line"
        :placeholder="$t('toolLines.prefix')"
        :aria-label="$t('toolLines.prefix')"
      />
      <input
        v-model="suffix"
        class="tln-field tool-field tool-field--line"
        :placeholder="$t('toolLines.suffix')"
        :aria-label="$t('toolLines.suffix')"
      />
      <input
        v-model="joiner"
        class="tln-field tool-field tool-field--line"
        :placeholder="$t('toolLines.joinWithEG')"
        :aria-label="$t('toolLines.separator')"
      />
      <label class="tln-chk tool-check"
        ><input v-model="isPerLine" type="checkbox" /> {{ $t('toolLines.onePerLine') }}</label
      >
    </div>

    <p v-if="'error' in transformed" class="tln-err tool-error">{{ transformed.error }}</p>
    <div v-else class="tln-block tool-block tool-box tool-box--titled">
      <div class="tln-bh tool-head">
        <span
          >{{ $t('toolLines.result') }}
          <span class="tln-count tool-count">· {{ summaryOf(transformed.count) }}</span></span
        >
        <button
          class="btn btn-icon btn-icon-xs tln-copy"
          :aria-label="$t('common.copy')"
          :data-tip="$t('common.copy')"
          @click="copy(output)"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" />
        </button>
      </div>
      <pre class="tln-text tool-text">{{ output }}</pre>
    </div>
  </div>
</template>

<style scoped src="./Styles/ToolLines.css"></style>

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
      class="tln-in tool-box"
      :placeholder="$t('toolLines.pasteLines')"
      spellcheck="false"
      :aria-label="$t('toolLines.lines')"
    ></textarea>

    <div class="tln-row tln-checks">
      <label class="tln-chk"
        ><input v-model="shouldTrim" type="checkbox" /> {{ $t('toolLines.trim') }}</label
      >
      <label class="tln-chk"
        ><input v-model="shouldDropBlank" type="checkbox" /> {{ $t('toolLines.dropBlanks') }}</label
      >
      <label class="tln-chk"
        ><input v-model="shouldDedupe" type="checkbox" /> {{ $t('toolLines.dedupe') }}</label
      >
    </div>

    <SegmentedControl v-model:picked="sort" :label="$t('toolLines.sort')" :options="SORT_OPTS" />

    <div class="tln-build">
      <div class="tln-row">
        <input
          v-model="splitBy"
          class="tln-field"
          placeholder='Split input by, e.g. ", " (blank = lines)'
          :aria-label="$t('toolLines.splitBy')"
        />
      </div>
      <div class="tln-row">
        <input
          v-model="find"
          class="tln-field"
          :placeholder="$t('toolLines.find')"
          :aria-label="$t('toolLines.find2')"
        />
        <input
          v-model="replace"
          class="tln-field"
          :placeholder="$t('toolLines.replace')"
          :aria-label="$t('toolLines.replace2')"
        />
      </div>
      <div class="tln-row">
        <SegmentedControl v-model:picked="mode" :options="MODES" />
        <label class="tln-chk">
          <input v-model="isCaseInsensitive" type="checkbox" /> {{ $t('toolLines.ignoreCase') }}
        </label>
      </div>
      <div class="tln-row">
        <input
          v-model="prefix"
          class="tln-field"
          :placeholder="$t('toolLines.prefixEachLine')"
          :aria-label="$t('toolLines.prefix')"
        />
        <input
          v-model="suffix"
          class="tln-field"
          :placeholder="$t('toolLines.suffix')"
          :aria-label="$t('toolLines.suffix2')"
        />
      </div>
      <div class="tln-row">
        <input
          v-model="joiner"
          class="tln-field"
          :placeholder="$t('toolLines.joinWithEG')"
          :aria-label="$t('toolLines.separator')"
        />
        <label class="tln-chk"
          ><input v-model="isPerLine" type="checkbox" /> {{ $t('toolLines.onePerLine') }}</label
        >
      </div>
    </div>

    <p v-if="'error' in transformed" class="tln-err">{{ transformed.error }}</p>
    <div v-else class="tln-block tool-box tool-box--titled">
      <div class="tln-bh">
        <span
          >{{ $t('toolLines.result') }}
          <span class="tln-count">· {{ summaryOf(transformed.count) }}</span></span
        >
        <button
          class="tln-copy"
          :aria-label="$t('common.copy')"
          :data-tip="$t('common.copy')"
          @click="copy(output)"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" />
        </button>
      </div>
      <pre class="tln-text">{{ output }}</pre>
    </div>
  </div>
</template>

<style scoped src="./Styles/ToolLines.css"></style>

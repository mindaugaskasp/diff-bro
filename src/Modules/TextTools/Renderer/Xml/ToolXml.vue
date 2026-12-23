<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { miniLines } from '../../../../Shared/Ui/Highlight/miniLines'
import { stringifyXml } from '../../Domain/Xml/stringifyXml'
import type { XmlNode } from '../../Domain/Xml/XmlNode'
import { xpath } from '../../Domain/Xml/xpath'
import HighlightedTextarea from '../Json/HighlightedTextarea.vue'
import { useJsonView } from '../Json/useJsonView'
import { offerToolOutput } from '../ToolPanel/offerToolOutput'
import { type ParsedXml, parseXml } from './parseXml'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'
import XmlTree from './XmlTree.vue'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

type Mode = 'pretty' | 'minify'

interface Filtered {
  readonly matches?: readonly (XmlNode | string)[]
  readonly count?: number
  readonly filterError?: string
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'pretty', label: 'Pretty' },
  { id: 'minify', label: 'Minify' }
]
const input = useToolDraft('xml.input')
const mode = ref<Mode>('pretty')
const filter = ref('')

function placedError(failed: Extract<ParsedXml, { error: string }>): string {
  if (failed.line === undefined) return failed.error
  return `${failed.error} (line ${String(failed.line)}, column ${String(failed.column)})`
}

function filteredOf(root: XmlNode, path: string): Filtered {
  const found = xpath(root, path)
  return 'error' in found
    ? { filterError: found.error }
    : { matches: found.matches, count: found.matches.length }
}

const parsed = computed(() => (input.value.trim() === '' ? null : parseXml(input.value)))
const root = computed(() => (parsed.value && 'root' in parsed.value ? parsed.value.root : null))
const errorText = computed(() =>
  parsed.value && 'error' in parsed.value ? placedError(parsed.value) : ''
)
const filtered = computed<Filtered>(() =>
  root.value && filter.value.trim() !== '' ? filteredOf(root.value, filter.value) : {}
)
const shaped = computed(() => (root.value ? stringifyXml(input.value, mode.value) : ''))
const treeNodesUnder = (tree: XmlNode): XmlNode[] =>
  filtered.value.matches?.filter((match): match is XmlNode => typeof match !== 'string') ?? [tree]
const matchTexts = computed(
  () => filtered.value.matches?.filter((match) => typeof match === 'string') ?? []
)
const { view, views, isTreeShown } = useJsonView(
  () => root.value !== null && treeNodesUnder(root.value).length > 0
)
// Colouring every line of a long result put a node on the page per token.
const MAX_COLOURED_LINES = 2000
const isShapedPlain = computed(() => shaped.value.split('\n').length > MAX_COLOURED_LINES)
const shapedLines = computed(() => miniLines(shaped.value, 'xml'))

const { copied, copy } = useCopy((text) => props.copyText(text))

offerToolOutput(
  () => shaped.value,
  () => 'xml'
)
</script>

<template>
  <div class="txm tool-panel" :class="{ compact: isCompact }">
    <HighlightedTextarea
      v-model="input"
      class="txm-in tool-box"
      language="xml"
      :placeholder="$t('toolXml.pasteXML')"
      :label="$t('toolXml.xML')"
    />

    <p v-if="errorText" class="txm-err tool-error">{{ errorText }}</p>

    <template v-else-if="root">
      <div class="txm-ctrls">
        <SegmentedControl v-model:picked="mode" :options="MODES" />
        <input
          v-model="filter"
          class="txm-filter tool-field tool-field--line"
          :placeholder="$t('toolXml.tagAttrXPath')"
          spellcheck="false"
          :aria-label="$t('toolXml.xPathFilter')"
        />
      </div>

      <p v-if="filtered.filterError" class="txm-err tool-error">{{ filtered.filterError }}</p>
      <template v-else>
        <div class="txm-block tool-block tool-box tool-box--titled">
          <div class="txm-bh tool-head">
            <span>{{ $t('toolXml.result') }}</span>
            <SegmentedControl v-model:picked="view" :options="views" is-compact />
            <span class="txm-count tool-count">{{
              filtered.count === undefined ? '' : $t('count.matches', filtered.count)
            }}</span>
            <button
              class="btn btn-icon btn-icon-xs txm-copy"
              :aria-label="$t('common.copy')"
              :data-tip="$t('common.copy')"
              @click="copy(shaped)"
            >
              <AppIcon :name="copied ? 'check' : 'copy'" />
            </button>
          </div>
          <div v-if="isTreeShown" class="txm-tree">
            <XmlTree v-for="(n, i) in treeNodesUnder(root)" :key="i" :node="n" />
          </div>
          <pre v-else-if="isShapedPlain" class="txm-text tool-text">{{ shaped }}</pre>
          <!-- prettier-ignore — whitespace between these tags renders. -->
          <pre v-else class="txm-text tool-text"><div
            v-for="(spans, i) in shapedLines"
            :key="i"
          ><span
            v-for="(span, j) in spans"
            :key="j"
            :class="span.role && `syn-${span.role}`"
          >{{ span.text }}</span></div></pre>
        </div>
        <ul v-if="matchTexts.length" class="txm-values">
          <li v-for="(v, i) in matchTexts" :key="i">{{ v }}</li>
        </ul>
      </template>
    </template>
  </div>
</template>

<style scoped src="./Styles/ToolXml.css"></style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { stringifyXml } from '../../Domain/Xml/stringifyXml'
import type { XmlNode } from '../../Domain/Xml/XmlNode'
import { xpath } from '../../Domain/Xml/xpath'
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

const { copied, copy } = useCopy((text) => props.copyText(text))

offerToolOutput(
  () => shaped.value,
  () => 'xml'
)
</script>

<template>
  <div class="txm tool-panel" :class="{ compact: isCompact }">
    <textarea
      v-model="input"
      class="txm-in tool-field tool-box"
      :placeholder="$t('toolXml.pasteXML')"
      spellcheck="false"
      :aria-label="$t('toolXml.xML')"
    ></textarea>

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
            <span>
              {{ $t('toolXml.result') }}
              <span v-if="filtered.count !== undefined" class="txm-count tool-count">
                · {{ $t('count.matches', filtered.count) }}
              </span>
            </span>
            <button
              class="btn btn-icon btn-icon-xs txm-copy"
              :aria-label="$t('common.copy')"
              :data-tip="$t('common.copy')"
              @click="copy(shaped)"
            >
              <AppIcon :name="copied ? 'check' : 'copy'" />
            </button>
          </div>
          <pre class="txm-text tool-text">{{ shaped }}</pre>
        </div>
        <ul v-if="matchTexts.length" class="txm-values">
          <li v-for="(v, i) in matchTexts" :key="i">{{ v }}</li>
        </ul>
        <div v-if="treeNodesUnder(root).length" class="txm-tree tool-box">
          <XmlTree v-for="(n, i) in treeNodesUnder(root)" :key="i" :node="n" />
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped src="./Styles/ToolXml.css"></style>

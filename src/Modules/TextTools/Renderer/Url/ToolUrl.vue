<script setup lang="ts">
// Encode and decode, plus a query table that rebuilds the URL as it is edited.
import { computed, ref, watch } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { buildQuery } from '../../Domain/Url/buildQuery'
import { decodeUrl } from '../../Domain/Url/decodeUrl'
import { encodeUrl } from '../../Domain/Url/encodeUrl'
import { parseQuery } from '../../Domain/Url/parseQuery'
import { offerToolOutput } from '../ToolPanel/offerToolOutput'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

interface ParamDraft {
  key: string
  text: string
}

const MODES = [
  { id: 'encode', label: 'Encode' },
  { id: 'decode', label: 'Decode' }
]
const scopes = computed(() => [
  { id: 'component', label: 'Component' },
  { id: 'full', label: t('toolUrl.fullUri') }
])

const mode = ref('encode')
const scope = ref('component')
const input = useToolDraft('url.input')
const isComponent = computed(() => scope.value === 'component')
const output = computed(() =>
  mode.value === 'encode'
    ? encodeUrl(input.value, isComponent.value)
    : decodeUrl(input.value, isComponent.value)
)

// The table is parsed from the input, so a fresh input replaces any row edits.
const stem = ref('')
const params = ref<ParamDraft[]>([])
watch(input, (url) => {
  const parsed = parseQuery(url)
  stem.value = parsed.stem
  params.value = parsed.params.map((param) => ({ ...param }))
})
const hasQuery = computed(() => input.value.includes('?'))
const rebuilt = computed(() => buildQuery(stem.value, params.value))

const { copied, copyMarked } = useCopy((text) => props.copyText(text))

offerToolOutput(
  () => output.value,
  () => 'plaintext'
)
</script>

<template>
  <div class="tur tool-panel" :class="{ compact: isCompact }">
    <div class="tur-ctrls">
      <SegmentedControl v-model:picked="mode" :options="MODES" />
      <SegmentedControl v-model:picked="scope" :options="scopes" />
    </div>

    <textarea
      v-model="input"
      class="tur-in tool-field tool-box"
      :placeholder="$t('toolUrl.uRLOrTextToEncode')"
      spellcheck="false"
      :aria-label="$t('toolUrl.uRLOrText')"
    ></textarea>
    <div class="tur-out tool-out tool-box">
      <span class="tur-out-v tool-out-value">{{ output || '—' }}</span>
      <button
        class="btn btn-icon btn-icon-xs tur-copy"
        :class="{ waiting: !output }"
        :aria-label="$t('toolUrl.copyResult')"
        :data-tip="$t('common.copy')"
        @click="copyMarked(output)"
      >
        <AppIcon :name="copied === output ? 'check' : 'copy'" />
      </button>
    </div>

    <div v-if="hasQuery" class="tur-params">
      <span class="tur-k tool-label">{{ $t('toolUrl.queryParameters') }}</span>
      <div v-for="(p, i) in params" :key="i" class="tur-row">
        <input
          v-model="p.key"
          class="tur-cell tool-field tool-field--line"
          spellcheck="false"
          :aria-label="$t('toolUrl.parameterKey')"
        />
        <input
          v-model="p.text"
          class="tur-cell tool-field tool-field--line"
          spellcheck="false"
          :aria-label="$t('toolUrl.parameterValue')"
        />
        <button
          class="btn btn-icon btn-icon-xs btn-danger tur-x"
          :aria-label="$t('toolUrl.removeParameter')"
          :data-tip="$t('common.remove')"
          @click="params.splice(i, 1)"
        >
          <AppIcon name="x" />
        </button>
      </div>
      <button class="btn btn-sm tur-add" @click="params.push({ key: '', text: '' })">
        <AppIcon name="plus" /> {{ $t('toolUrl.parameter') }}
      </button>
      <div class="tur-out tool-out">
        <span class="tur-out-v tool-out-value">{{ rebuilt }}</span>
        <button
          class="btn btn-icon btn-icon-xs tur-copy"
          :aria-label="$t('toolUrl.copyURL')"
          :data-tip="$t('common.copy')"
          @click="copyMarked(rebuilt)"
        >
          <AppIcon :name="copied === rebuilt ? 'check' : 'copy'" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped src="./Styles/ToolUrl.css"></style>

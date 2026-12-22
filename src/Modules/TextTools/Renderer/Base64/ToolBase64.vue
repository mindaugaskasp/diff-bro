<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { base64DecodeParts } from './base64DecodeParts'
import { base64Encode } from './base64Encode'
import { byteLength } from './byteLength'
import { offerToolOutput } from '../ToolPanel/offerToolOutput'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

interface Converted {
  readonly output: string
  readonly error?: string
}

const modes = computed(() => [
  { id: 'encode', label: t('toolBase64.encode') },
  { id: 'decode', label: t('toolBase64.decode') }
])
const input = useToolDraft('base64.input')
const mode = ref('encode')
const isUrlSafe = ref(false)
const shouldWrap = ref(false)

function convertedText(text: string): string {
  if (mode.value === 'decode') return base64DecodeParts(text)
  return base64Encode(text, { isUrlSafe: isUrlSafe.value, shouldWrap: shouldWrap.value })
}

const converted = computed<Converted>(() => {
  try {
    return { output: input.value === '' ? '' : convertedText(input.value) }
  } catch {
    return { output: '', error: t('toolBase64.invalid') }
  }
})
const summary = computed(() => {
  const { output } = converted.value
  return mode.value === 'encode'
    ? `${String(byteLength(input.value))} B → ${String(output.length)} chars`
    : `${String(input.value.length)} chars → ${String(byteLength(output))} B`
})

const { copied, copy } = useCopy((text) => props.copyText(text))

offerToolOutput(
  () => converted.value.output,
  () => 'plaintext'
)
</script>

<template>
  <div class="tb tool-panel" :class="{ compact: isCompact }">
    <SegmentedControl v-model:picked="mode" :options="modes" />
    <textarea
      v-model="input"
      class="tb-in tool-field tool-box"
      :placeholder="
        mode === 'encode' ? $t('toolBase64.textToEncode') : $t('toolBase64.base64ToDecode')
      "
      spellcheck="false"
      :aria-label="$t('toolBase64.base64Input')"
    ></textarea>

    <div v-if="mode === 'encode'" class="tb-opts">
      <label class="tb-chk tool-check"
        ><input v-model="isUrlSafe" type="checkbox" /> {{ $t('toolBase64.uRLSafe') }}</label
      >
      <label class="tb-chk tool-check"
        ><input v-model="shouldWrap" type="checkbox" /> {{ $t('toolBase64.wrap76Cols') }}</label
      >
    </div>

    <p v-if="converted.error" class="tb-err tool-error">{{ converted.error }}</p>
    <div v-else class="tb-block tool-block tool-box tool-box--titled">
      <div class="tb-bh tool-head">
        <span
          >{{ $t('toolBase64.result') }}
          <span v-if="input" class="tb-count tool-count">· {{ summary }}</span></span
        >
        <button
          class="btn btn-icon btn-icon-xs tb-copy"
          :aria-label="$t('common.copy')"
          :data-tip="$t('common.copy')"
          @click="copy(converted.output)"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" />
        </button>
      </div>
      <pre class="tb-text tool-text">{{ converted.output }}</pre>
    </div>
  </div>
</template>

<style scoped src="./Styles/ToolBase64.css"></style>

<script setup>
import { useToolDraft } from '../../../Modules/TextTools/renderer'
import { computed, ref } from 'vue'
import { t } from '../i18n'
import { base64DecodeParts, base64Encode, byteLength } from '../../../Modules/TextTools/renderer'
import SegmentedControl from '../../../Shared/Ui/SegmentedControl.vue'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import { offerToolOutput } from '../../../Modules/TextTools/renderer'
import { useCopyFeedback } from '../../../Shared/Ui/useCopyFeedback'

defineProps({ compact: { type: Boolean, default: false } })

const modes = computed(() => [
  { id: 'encode', label: t('toolBase64.encode') },
  { id: 'decode', label: t('toolBase64.decode') }
])
const input = useToolDraft('base64.input')
const mode = ref('encode')
const urlSafe = ref(false)
const wrap = ref(false)

const result = computed(() => {
  const text = input.value
  if (!text) return { output: '' }
  try {
    if (mode.value === 'encode')
      return { output: base64Encode(text, { isUrlSafe: urlSafe.value, shouldWrap: wrap.value }) }
    return { output: base64DecodeParts(text) }
  } catch {
    return { error: t('toolBase64.invalid') }
  }
})
const summary = computed(() => {
  const text = input.value
  const out = result.value.output || ''
  return mode.value === 'encode'
    ? `${byteLength(text)} B → ${out.length} chars`
    : `${text.length} chars → ${byteLength(out)} B`
})

const { copied, flash } = useCopyFeedback()
async function copy() {
  if (!result.value.output) return
  const res = await window.api.copyText(result.value.output)
  if (!res?.ok) return
  flash()
}

// Offer this panel's result to the dialog's Save-as-snippet action.
offerToolOutput(
  () => result.value.output ?? '',
  () => 'plaintext'
)
</script>

<template>
  <div class="tb" :class="{ compact }">
    <SegmentedControl v-model:picked="mode" :options="modes" />
    <textarea
      v-model="input"
      class="tb-in"
      :placeholder="
        mode === 'encode' ? $t('toolBase64.textToEncode') : $t('toolBase64.base64ToDecode')
      "
      spellcheck="false"
      :aria-label="$t('toolBase64.base64Input')"
    ></textarea>

    <div v-if="mode === 'encode'" class="tb-opts">
      <label class="tb-chk"
        ><input v-model="urlSafe" type="checkbox" /> {{ $t('toolBase64.uRLSafe') }}</label
      >
      <label class="tb-chk"
        ><input v-model="wrap" type="checkbox" /> {{ $t('toolBase64.wrap76Cols') }}</label
      >
    </div>

    <p v-if="result.error" class="tb-err">{{ result.error }}</p>
    <div v-else class="tb-block">
      <div class="tb-bh">
        <span
          >{{ $t('toolBase64.result') }}
          <span v-if="input" class="tb-count">· {{ summary }}</span></span
        >
        <button
          class="tb-copy"
          :aria-label="$t('common.copy')"
          :data-tip="$t('common.copy')"
          @click="copy"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" />
        </button>
      </div>
      <pre class="tb-text">{{ result.output }}</pre>
    </div>
  </div>
</template>

<style scoped src="./styles/ToolBase64.css"></style>

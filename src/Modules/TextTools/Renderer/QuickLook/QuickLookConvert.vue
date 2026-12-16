<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { isStepBack } from '../../../../Shared/Ui/Keyboard/isStepBack'
import { isChord } from '../../../../Shared/Ui/Keyboard/rowChords'
import { toolHue } from '../../Domain/ToolRegistry/toolHue'
import type { HashClient } from '../../Contract/HashClient'
import ToolBase64 from '../Base64/ToolBase64.vue'
import ToolEpoch from '../Epoch/ToolEpoch.vue'
import ToolHash from '../Hash/ToolHash.vue'
import ToolJson from '../Json/ToolJson.vue'
import ToolJwt from '../Jwt/ToolJwt.vue'
import ToolLines from '../Lines/ToolLines.vue'
import ToolRegex from '../Regex/ToolRegex.vue'
import ToolUrl from '../Url/ToolUrl.vue'
import ToolUuid from '../Uuid/ToolUuid.vue'
import ToolXml from '../Xml/ToolXml.vue'
import { usePanelScroll } from './usePanelScroll'

const props = withDefaults(
  defineProps<{
    tool: { readonly name: string; readonly panel: string }
    // The panel stays mounted while the list is showing, so it needs telling.
    isVisible?: boolean
    copyText: CopyText
    hashText: HashClient['hashText']
    hashFile: HashClient['hashFile']
  }>(),
  { isVisible: true }
)
const emit = defineEmits<{ back: []; dismiss: []; take: []; keep: [] }>()

const PANEL_ICONS: ReadonlyMap<string, string> = new Map([
  ['epoch', 'clock'],
  ['uuid', 'hash'],
  ['url', 'link'],
  ['jwt', 'shield-check'],
  ['json', 'braces'],
  ['lines', 'list'],
  ['hash', 'fingerprint'],
  ['regex', 'regex'],
  ['base64', 'binary'],
  ['xml', 'code']
])
const headIcon = computed(() => PANEL_ICONS.get(props.tool.panel) ?? 'wrench')
const headHue = computed(() => toolHue(props.tool.panel))

function onChord(pressed: KeyboardEvent): void {
  const isTake = isChord(pressed, 'enter')
  if (!isTake && !isChord(pressed, 's')) return
  pressed.preventDefault()
  if (isTake) emit('take')
  else emit('keep')
}

const panelEl = ref<HTMLElement | null>(null)
const { onKeydown: onPanelKeys } = usePanelScroll(panelEl)
function stepBack(pressed: KeyboardEvent): void {
  if (!isStepBack(pressed)) return
  pressed.preventDefault()
  emit('back')
}
// Without a focused field, Escape fires on body and never reaches the handler here.
function focusFirstField(): void {
  void nextTick(() => {
    const field = panelEl.value?.querySelector<HTMLElement>('input, textarea')
    ;(field ?? panelEl.value)?.focus()
  })
}
onMounted(focusFirstField)
watch(
  () => props.isVisible,
  (isShown) => {
    if (isShown) focusFirstField()
  }
)
</script>

<template>
  <div class="qc" @keydown.escape="$emit('dismiss')" @keydown.left="stepBack" @keydown="onChord">
    <div class="qc-head band">
      <button
        class="btn btn-icon qc-back"
        :data-tip="$t('quickLook.backTip')"
        :aria-label="$t('quickLook.backLabel')"
        @click="$emit('back')"
      >
        <AppIcon name="chevron-left" />
      </button>
      <span class="glyph-well row-well qc-ico" :data-hue="headHue">
        <AppIcon :name="headIcon" />
      </span>
      <span class="qc-name">{{ tool.name }}</span>
      <kbd class="ql-kbd">{{ $t('quickLookConvert.esc') }}</kbd>
    </div>

    <div ref="panelEl" class="qc-panel" tabindex="-1" @keydown="onPanelKeys">
      <KeepAlive>
        <ToolEpoch v-if="tool.panel === 'epoch'" is-compact :copy-text="copyText" />
        <ToolUuid v-else-if="tool.panel === 'uuid'" is-compact :copy-text="copyText" />
        <ToolUrl v-else-if="tool.panel === 'url'" is-compact :copy-text="copyText" />
        <ToolJwt v-else-if="tool.panel === 'jwt'" is-compact :copy-text="copyText" />
        <ToolJson v-else-if="tool.panel === 'json'" is-compact :copy-text="copyText" />
        <ToolLines v-else-if="tool.panel === 'lines'" is-compact :copy-text="copyText" />
        <ToolHash
          v-else-if="tool.panel === 'hash'"
          is-compact
          :copy-text="copyText"
          :hash-text="hashText"
          :hash-file="hashFile"
        />
        <ToolRegex v-else-if="tool.panel === 'regex'" is-compact :copy-text="copyText" />
        <ToolBase64 v-else-if="tool.panel === 'base64'" is-compact :copy-text="copyText" />
        <ToolXml v-else-if="tool.panel === 'xml'" is-compact :copy-text="copyText" />
      </KeepAlive>
    </div>
  </div>
</template>

<style scoped src="./Styles/QuickLookConvert.css"></style>

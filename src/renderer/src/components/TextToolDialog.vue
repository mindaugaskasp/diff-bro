<script setup>
// The frame around one tool panel: dialog chrome, the title from the shared
// registry, and the panel itself. Every tool is a rich panel now, so there is no
// text-buffer branch — a new tool is a registry entry (utils/tools.js) plus a
// case below, never another dialog component.
import { computed, nextTick, onMounted, ref } from 'vue'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { toolOutput } from '../../../Modules/TextTools/renderer'
import { TOOL_DIALOG_KEY, TOOL_DIALOG_SIZE, toolById } from '../../../Modules/TextTools/renderer'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { t } from '../../../Shared/Ui/t'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'
import {
  ToolBase64,
  ToolEpoch,
  ToolHash,
  ToolJson,
  ToolJwt,
  ToolLines,
  ToolRegex,
  ToolUrl,
  ToolUuid,
  ToolXml
} from '../../../Modules/TextTools/renderer'
import { copyText } from '../../../App/Renderer/copyText'
import { hashFile } from '../../../App/Renderer/hashFile'
import { hashText } from '../../../App/Renderer/hashText'
import { useUiStore } from '../../../App/Renderer/useUiStore'

const props = defineProps({
  // A tool id from the registry — which panel this dialog is showing.
  tool: { type: String, required: true }
})

const PANELS = {
  epoch: ToolEpoch,
  uuid: ToolUuid,
  url: ToolUrl,
  jwt: ToolJwt,
  json: ToolJson,
  lines: ToolLines,
  base64: ToolBase64,
  xml: ToolXml,
  regex: ToolRegex
}
const panel = computed(() => (Object.hasOwn(PANELS, props.tool) ? PANELS[props.tool] : null))

const ui = useUiStore()
const settings = useSettingsStore()
const snippets = useSnippetStore()
const nameKey = computed(() => toolById(props.tool)?.nameKey)
const title = computed(() => (nameKey.value ? t(nameKey.value) : t('tools.fallbackTitle')))
// "Paste JSON" alone tells a first-time user nothing about what pasting buys.
const descKey = computed(() => toolById(props.tool)?.descKey)

// Re-read on every render rather than once: a panel's output changes as it is
// typed into, and an empty tool has nothing worth keeping.
const keepable = () => toolOutput()

// The tool closes FIRST — the editor over a tool dialog is two stacked dialogs,
// which the diagram expander already avoids.
function saveAsSnippet() {
  const out = keepable()
  if (!out) return
  close()
  snippets.startNewSnippetFrom(out.text, out.language)
}

// Land the caret in the panel's first field, as the launcher does — otherwise
// the first Tab lands on Close and you cannot paste without reaching for a mouse.
const body = ref(null)
onMounted(() => nextTick(() => body.value?.querySelector('input, textarea')?.focus()))

function close() {
  ui.textTool = null
}
</script>

<template>
  <DialogShell
    is-resizable
    :is-maximized="settings.maximizeDialogs"
    should-close-on-backdrop
    :initial-size="settings.dialogSize(TOOL_DIALOG_KEY) ?? TOOL_DIALOG_SIZE"
    :title="title"
    @close="close"
    @resize="(size) => settings.setDialogSize(TOOL_DIALOG_KEY, size)"
  >
    <p v-if="descKey" class="tt-desc">{{ t(descKey) }}</p>
    <div ref="body" class="tt-body">
      <ToolHash
        v-if="tool === 'hash'"
        :copy-text="copyText"
        :hash-text="hashText"
        :hash-file="hashFile"
      />
      <component :is="panel" v-else-if="panel" :copy-text="copyText" />
    </div>
    <template #actions>
      <button
        v-if="keepable()"
        class="btn"
        :data-tip="$t('textToolDialog.keepThisInYourSnippet')"
        @click="saveAsSnippet"
      >
        {{ $t('textToolDialog.saveAsSnippet') }}
      </button>
      <button class="btn btn-ghost" @click="close">{{ $t('common.close') }}</button>
    </template>
  </DialogShell>
</template>

<style scoped src="./styles/TextToolDialog.css"></style>

<script setup lang="ts">
// The frame around one tool panel: dialog chrome, the title from the shared
// registry, and the panel itself. A new tool is a registry entry plus a case
// below, never another dialog component.
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import {
  TOOL_DIALOG_KEY,
  TOOL_DIALOG_SIZE,
  ToolBase64,
  ToolEpoch,
  ToolHash,
  ToolJson,
  ToolJwt,
  ToolLines,
  ToolRegex,
  ToolUrl,
  ToolUuid,
  ToolXml,
  toolById,
  toolOutput
} from '../../../Modules/TextTools/renderer'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { copyText } from '../Clipboard/copyText'
import { hashFile } from './hashFile'
import { hashText } from './hashText'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useUiStore } from '../Window/useUiStore'

// A tool id from the registry: which panel this dialog is showing.
const props = defineProps<{ tool: string }>()

const shell = useUiStore()
const settings = useSettingsStore()
const snippets = useSnippetStore()
const nameKey = computed(() => toolById(props.tool)?.nameKey)
const title = computed(() => (nameKey.value ? t(nameKey.value) : t('tools.fallbackTitle')))
// "Paste JSON" alone tells a first-time user nothing about what pasting buys.
const descKey = computed(() => toolById(props.tool)?.descKey)

function close(): void {
  shell.textTool = null
}

// The tool closes first: the editor over a tool dialog would be two stacked dialogs.
function keepAsSnippet(): void {
  const kept = toolOutput()
  if (!kept) return
  close()
  snippets.startNewSnippetFrom(kept.text, kept.language)
}

// The caret lands in the panel's first field, as in the launcher; otherwise the
// first Tab lands on Close and you cannot paste without reaching for a mouse.
const body = useTemplateRef<HTMLElement>('body')
onMounted(() => {
  void nextTick(() => {
    body.value?.querySelector<HTMLElement>('input, textarea')?.focus()
  })
})
</script>

<template>
  <DialogShell
    size="large"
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
      <ToolEpoch v-else-if="tool === 'epoch'" :copy-text="copyText" />
      <ToolUuid v-else-if="tool === 'uuid'" :copy-text="copyText" />
      <ToolUrl v-else-if="tool === 'url'" :copy-text="copyText" />
      <ToolJwt v-else-if="tool === 'jwt'" :copy-text="copyText" />
      <ToolJson v-else-if="tool === 'json'" :copy-text="copyText" />
      <ToolLines v-else-if="tool === 'lines'" :copy-text="copyText" />
      <ToolBase64 v-else-if="tool === 'base64'" :copy-text="copyText" />
      <ToolXml v-else-if="tool === 'xml'" :copy-text="copyText" />
      <ToolRegex v-else-if="tool === 'regex'" :copy-text="copyText" />
    </div>
    <template #actions>
      <!-- Read on every render: the output changes as the panel is typed into. -->
      <button
        v-if="toolOutput()"
        class="btn"
        :data-tip="$t('textToolDialog.keepThisInYourSnippet')"
        @click="keepAsSnippet"
      >
        {{ $t('textToolDialog.saveAsSnippet') }}
      </button>
      <button class="btn" @click="close">{{ $t('common.close') }}</button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/TextToolDialog.css"></style>

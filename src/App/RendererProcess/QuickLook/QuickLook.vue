<script setup lang="ts">
// Root of the quick look-up window (src/App/MainProcess/QuickLook/buildLauncher.ts); its logic is the QuickLook module's.
import { computed, onMounted, useTemplateRef } from 'vue'
import {
  LauncherFooter,
  LauncherResults,
  LauncherSearch,
  enterHintKey,
  useLauncher,
  useLauncherFocus
} from '../../../Modules/QuickLook/renderer'
import { QuickLookConvert } from '../../../Modules/TextTools/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { isMac } from '../../../Shared/Ui/Keyboard/isMac'
import { copyText } from '../Clipboard/copyText'
import { hashFile } from '../TextTools/hashFile'
import { hashText } from '../TextTools/hashText'
import { launcherPortsOf, rowPaintOf } from './launcherPorts'
import QuickLookCompose from './QuickLookCompose.vue'
import { useSnippetStore } from '../Snippets/useSnippetStore'

const snippets = useSnippetStore()
const launcher = useLauncher(launcherPortsOf(snippets))
const { query, selected, results, convertTool, lastTool, copiedName, copiedIndex } = launcher
const { onKeydown, choose, openFromSheet, dismiss, exitConvert, compose } = launcher
const { isToolsOpen, isCopied, isClosing } = launcher
const {
  isComposing,
  name: composeName,
  body: composeBody,
  language: composeLanguage,
  resolvedLanguage: composeResolved,
  canSave: canSaveCompose,
  isDirty: isComposeDirty,
  isSaving: isComposeSaving,
  open: openCompose,
  cancel: cancelCompose,
  save: saveCompose
} = compose
const newKey = isMac ? '⌘N' : 'Ctrl+N'
const paint = rowPaintOf((tag) => snippets.colorOf(tag))
const input = useTemplateRef('input')
const composeEl = useTemplateRef('composeEl')
const enterKey = computed(() => enterHintKey(results.value[selected.value], isToolsOpen.value))
const { focusInput, reclaimKeyboard } = useLauncherFocus({
  input,
  composeEl,
  isComposing,
  convertTool
})
// The + and Cmd+N are the same action: whatever was typed becomes the name.
const addSnippet = (): void => {
  openCompose({ name: query.value.trim() })
}

onMounted(() => {
  focusInput()
  window.api.onQuickLookShow(() => {
    launcher.refresh()
    focusInput()
  })
  window.api.onQuickLookDismiss(dismiss)
})
</script>

<template>
  <div class="ql" :class="{ closing: isClosing }" @click="reclaimKeyboard">
    <!-- Mounted once and hidden, never destroyed: backing out to the list must
         not discard what you typed into a tool. -->
    <transition name="ql-panel">
      <QuickLookConvert
        v-if="lastTool"
        v-show="convertTool"
        :tool="lastTool"
        :is-visible="!!convertTool"
        :copy-text="copyText"
        :hash-text="hashText"
        :hash-file="hashFile"
        @back="exitConvert"
        @dismiss="dismiss"
      />
    </transition>
    <template v-if="!convertTool">
      <QuickLookCompose
        v-if="isComposing"
        ref="composeEl"
        v-model:name="composeName"
        v-model:body="composeBody"
        v-model:language="composeLanguage"
        :resolved-language="composeResolved"
        :can-save="canSaveCompose"
        :can-step-back="!isComposeDirty"
        :is-saving="isComposeSaving"
        @save="saveCompose"
        @back="cancelCompose"
        @dismiss="dismiss"
        @open="openFromSheet"
      />
      <template v-else>
        <LauncherSearch
          ref="input"
          v-model:query="query"
          :new-key="newKey"
          @keydown="onKeydown"
          @add="addSnippet"
        />
        <LauncherResults
          v-model:selected="selected"
          :results="results"
          :is-copied="isCopied"
          :copied-index="copiedIndex"
          :is-tools-open="isToolsOpen"
          :new-key="newKey"
          :paint="paint"
          @choose="choose"
        />
        <LauncherFooter :enter-key="enterKey" :is-mac="isMac" />
      </template>
    </template>

    <transition name="ql-toast">
      <div v-if="isCopied" class="ql-toast" role="status">
        <AppIcon name="check" class="ok" /> {{ $t('common.copied') }}
        <strong>{{ copiedName }}</strong>
      </div>
    </transition>
  </div>
</template>

<style scoped src="../../../Modules/QuickLook/Renderer/Styles/QuickLook.css"></style>

<script setup>
// Root of the quick look-up window (src/App/Main/buildLauncher.ts); its logic is the QuickLook module's.
import { computed, onMounted, ref } from 'vue'
import {
  LauncherFooter,
  LauncherResults,
  LauncherSearch,
  enterHintKey,
  useLauncher,
  useLauncherFocus
} from '../../../Modules/QuickLook/renderer'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import QuickLookCompose from './QuickLookCompose.vue'
import { QuickLookConvert } from '../../../Modules/TextTools/renderer'
import { copyText } from '../../../App/Renderer/copyText'
import { hashFile } from '../../../App/Renderer/hashFile'
import { hashText } from '../../../App/Renderer/hashText'
import { launcherPortsOf, rowPaintOf } from '../../../App/Renderer/launcherPorts'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { isMac } from '../../../Shared/Ui/isMac'

const snippets = useSnippetStore()
const launcher = useLauncher(launcherPortsOf(snippets))
const { query, selected, results, convertTool, lastTool, copiedName, copiedIndex } = launcher
const { onKeydown, choose, openFromSheet, dismiss, exitConvert, compose } = launcher
const { isToolsOpen: toolsOpen, isCopied: copied, isClosing: closing } = launcher
const {
  isComposing: composing,
  name: composeName,
  body: composeBody,
  language: composeLanguage,
  resolvedLanguage: composeResolved,
  canSave: composeCanSave,
  isDirty: composeDirty,
  isSaving: composeSaving,
  open: openCompose,
  cancel: cancelCompose,
  save: saveCompose
} = compose
const newKey = isMac ? '⌘N' : 'Ctrl+N'
const paint = rowPaintOf((tag) => snippets.colorOf(tag))
const input = ref(null)
const composeEl = ref(null)
const enterKey = computed(() => enterHintKey(results.value[selected.value], toolsOpen.value) ?? '')
const { focusInput, reclaimKeyboard } = useLauncherFocus({
  input,
  composeEl,
  isComposing: composing,
  convertTool
})
// The + and Cmd+N are the same action: whatever was typed becomes the name.
const addSnippet = () => openCompose({ name: query.value.trim() })

onMounted(() => {
  focusInput()
  window.api.onQuickLookShow(() => {
    launcher.refresh()
    focusInput()
  })
})
</script>

<template>
  <div class="ql" :class="{ closing }" @click="reclaimKeyboard">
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
        v-if="composing"
        ref="composeEl"
        v-model:name="composeName"
        v-model:body="composeBody"
        v-model:language="composeLanguage"
        :resolved-language="composeResolved"
        :can-save="composeCanSave"
        :can-step-back="!composeDirty"
        :saving="composeSaving"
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
          :is-copied="copied"
          :copied-index="copiedIndex"
          :is-tools-open="toolsOpen"
          :new-key="newKey"
          :paint="paint"
          @choose="choose"
        />
        <LauncherFooter :enter-key="enterKey" :is-mac="isMac" />
      </template>
    </template>

    <transition name="ql-toast">
      <div v-if="copied" class="ql-toast" role="status">
        <AppIcon name="check" class="ok" /> {{ $t('common.copied') }}
        <strong>{{ copiedName }}</strong>
      </div>
    </transition>
  </div>
</template>

<style scoped src="../../../Modules/QuickLook/Renderer/Styles/QuickLook.css"></style>

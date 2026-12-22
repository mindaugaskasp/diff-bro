<script setup lang="ts">
// Root of the quick look-up window (src/App/MainProcess/QuickLook/buildLauncher.ts); its logic is the QuickLook module's.
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import {
  LauncherFooter,
  LauncherResults,
  LauncherSearch,
  useClickThrough,
  useLauncher,
  useLauncherFocus,
  useLauncherView
} from '../../../Modules/QuickLook/renderer'
import { QuickLookConvert, toolOutput } from '../../../Modules/TextTools/renderer'
import { isMac } from '../../../Shared/Ui/Keyboard/isMac'
import { copyText } from '../Clipboard/copyText'
import { hashFile } from '../TextTools/hashFile'
import { hashText } from '../TextTools/hashText'
import { languageName, launcherPortsOf, rowPaintOf } from './launcherPorts'
import { pageRoute } from './pageRoute'
import QuickLookCompose from './QuickLookCompose.vue'
import { useSnippetStore } from '../Snippets/useSnippetStore'

const snippets = useSnippetStore()
const launcher = useLauncher(launcherPortsOf(snippets))
const { query, selected, results, convertTool, lastTool, copiedIndex, card } = launcher
const { onKeydown, choose, openFromSheet, dismiss, exitConvert, compose, isDraftKept } = launcher
const { isToolsOpen, isLibraryOpen, isCopied, isClosing } = launcher
const { isComposing, name: composeName, body: composeBody, language: composeLanguage } = compose
const isOverlay = pageRoute() === 'overlay'
const view = useLauncherView(launcher, { isOverlay, toolOutput })
const newKey = isMac ? '⌘N' : 'Ctrl+N'
const activeRow = computed(() => (card.size.value.kind === 'bare' ? null : selected.value))
const paint = rowPaintOf((tag) => snippets.colorOf(tag))
const input = useTemplateRef('input')
const composeEl = useTemplateRef('composeEl')
const cardEl = useTemplateRef<HTMLElement>('cardEl')
const { focusInput, reclaimKeyboard } = useLauncherFocus({
  input,
  composeEl,
  isComposing,
  convertTool
})
const passing = useClickThrough(cardEl, {
  pointer: (isOverCard) => void window.api.quickLookPointer({ isOverCard }),
  dismiss
})

onMounted(() => {
  focusInput()
  window.api.onQuickLookShow(() => {
    passing.forget()
    launcher.refresh()
    view.enter()
    focusInput()
  })
  window.api.onQuickLookDismiss(dismiss)
  if (!isOverlay) return
  document.addEventListener('mousemove', passing.onMove)
  document.addEventListener('mousedown', passing.onPress)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousemove', passing.onMove)
  document.removeEventListener('mousedown', passing.onPress)
})
</script>

<template>
  <div
    ref="cardEl"
    class="ql"
    :class="{ closing: isClosing, entering: view.isEntering.value }"
    :style="view.cardStyle.value"
    :data-size="card.size.value.kind"
    @click="reclaimKeyboard"
  >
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
        @take="view.takeToolOutput"
        @keep="view.keepToolOutput"
      />
    </transition>
    <LauncherFooter
      v-if="convertTool"
      :line="view.toolFooter.value"
      :is-mac="isMac"
      :language-name="languageName"
    />
    <template v-else>
      <transition name="ql-sheet">
        <QuickLookCompose
          v-if="isComposing"
          ref="composeEl"
          v-model:name="composeName"
          v-model:body="composeBody"
          v-model:language="composeLanguage"
          :resolved-language="compose.resolvedLanguage.value"
          :can-save="compose.canSave.value"
          :can-step-back="!compose.isDirty.value"
          :is-saving="compose.isSaving.value"
          :is-draft-kept="isDraftKept"
          :is-asking-discard="launcher.discardGuard.isAsking.value"
          :footer="view.composeFooter"
          :is-mac="isMac"
          @save="compose.save"
          @back="launcher.discardGuard.back"
          @discard="launcher.discardGuard.discard"
          @dismiss="dismiss"
          @open="openFromSheet"
        />
      </transition>
      <transition name="ql-list">
        <div v-if="!isComposing" class="ql-list">
          <LauncherSearch
            ref="input"
            v-model:query="query"
            :new-key="newKey"
            :shelf="view.shelf.value"
            :can-add="!launcher.isLibraryUnreadable.value"
            :active-row="activeRow"
            @keydown="onKeydown"
            @add="launcher.startCompose"
            @shelf="view.toggleShelf"
          />
          <template v-if="card.size.value.kind !== 'bare'">
            <LauncherResults
              v-model:selected="selected"
              :results="results"
              :is-copied="isCopied"
              :copied-index="copiedIndex"
              :is-tools-open="isToolsOpen"
              :is-library-open="isLibraryOpen"
              :new-key="newKey"
              :paint="paint"
              @choose="choose"
            />
            <LauncherFooter
              :line="view.rowsFooter.value"
              :is-mac="isMac"
              :language-name="languageName"
            />
          </template>
        </div>
      </transition>
    </template>
  </div>
</template>

<style scoped src="../../../Modules/QuickLook/Renderer/Styles/QuickLook.css"></style>

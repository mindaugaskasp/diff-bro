<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { DiskChangeNotice } from '../../Modules/Comparison/renderer'
import { useSessionPersistence } from '../../Modules/Tabs/renderer'
import { isMac } from '../../Shared/Ui/Keyboard/isMac'
import MatrixRain from '../../Shared/Ui/Theme/MatrixRain.vue'
import NyanLane from '../../Shared/Ui/Theme/NyanLane.vue'
import { usePasteShortcut } from '../../Shared/Ui/Keyboard/usePasteShortcut'
import { useTabCycleKeys } from '../../Shared/Ui/Keyboard/useTabCycleKeys'
import AppDialogs from './Window/AppDialogs.vue'
import { ProposalBar, ProposalUndoNotice } from './Claude/claudeViews'
import { editorViews as EditorViews } from './Editor/editorViews'
import ComparisonOutlet from './Comparison/ComparisonOutlet.vue'
import { ReceivedBar } from './LAN/lanViews'
import { listenToMain } from './WindowApi/listenToMain'
import MenuBar from './AppMenu/MenuBar.vue'
import { useNativeMenuView } from './AppMenu/useNativeMenuView'
import TourLayer from './Onboarding/OnboardingTourLayer.vue'
import SavedDiffs from './Sidebar/SavedDiffs.vue'
import { seedFirstRunExamples } from './Onboarding/seedFirstRunExamples'
import { useDiagramWarmup, useSnippetDiffSync } from './Snippets/snippetComposables'
import TabColumn from './Tabs/TabColumn.vue'
import TopBar from './Toolbar/TopBar.vue'
import AppUpdatedNotice from './BundleUpdate/UpdatedNotice.vue'
import { useCommands } from './Command/useCommands'
import { useDiffStore } from './Comparison/useDiffStore'
import { useImageExportStore } from './ImageExport/useImageExportStore'
import { usePasteToCompareStore } from './Comparison/usePasteToCompareStore'
import { usePresentationKeys } from './Presentation/usePresentationKeys'
import { useSettingsStore } from './Settings/useSettingsStore'
import { useSnippetTabs } from './Tabs/useSnippetTabs'
import { useTabsStore } from './Tabs/useTabsStore'
import { useUiStore } from './Window/useUiStore'
import { useWindowFileDrop } from './Drop/useWindowFileDrop'
import { useWindowFocusRefresh } from './Window/useWindowFocusRefresh'
import AppTooltip from './Window/WindowTooltip.vue'

const store = useDiffStore()
const shell = useUiStore()
const imageExport = useImageExportStore()
const tabs = useTabsStore()
tabs.init()
const settings = useSettingsStore()

const { runFromMenu, runCli } = useCommands()
useTabCycleKeys(runFromMenu)

settings.initTheme()
useNativeMenuView()
listenToMain({ comparison: store, runFromMenu, runCli })
usePasteShortcut(() => {
  void usePasteToCompareStore().request()
})
// Writes only after the session is read back, so a blank window cannot overwrite it.
const session = useSessionPersistence(useTabsStore())
onBeforeUnmount(session.stop)
useDiagramWarmup()
// Main holds a diffbro command until the restored session is in place.
onMounted(async () => {
  await tabs.restoreSession()
  window.api.cliReady()
})
onMounted(seedFirstRunExamples)

const { activeSnippetTab, snippetTabs } = useSnippetTabs()
// Window-level file drops stand down while a document or pane handles its own.
const isDropSuppressed = computed(
  () =>
    !!activeSnippetTab.value || !!shell.textTool || shell.showCryptDialog || store.mode === 'paste'
)
const {
  active: isDragActive,
  needsDiffRegion: isDiffRegionNeeded,
  dragKind,
  handlers: dropHandlers
} = useWindowFileDrop(store, isDropSuppressed)
useSnippetDiffSync()
usePresentationKeys()
useWindowFocusRefresh()
</script>

<template>
  <div class="app" :class="{ presenting: shell.presenting }" v-on="dropHandlers">
    <NyanLane v-if="settings.theme === 'nyan'" />
    <MenuBar v-if="!isMac && !shell.presenting" />

    <div class="body">
      <SavedDiffs />
      <TabColumn v-if="settings.tabPlacement === 'left'" side="left" />
      <!-- The tab strip sits outside .content, which is what the image export photographs. -->
      <div class="pane" data-drop-region="diff">
        <transition name="fade">
          <div v-if="isDragActive && isDiffRegionNeeded" class="drop-overlay in-pane">
            <div class="drop-card">
              {{ dragKind === 'diff' ? $t('app.dropADiffTo') : $t('app.dropASnippetTo') }}
            </div>
          </div>
        </transition>
        <TopBar />
        <ProposalBar />
        <ReceivedBar />
        <!-- A class, not a v-if: a leaving toast would fade into the shot. -->
        <main
          class="content"
          data-tour="pane"
          :class="{
            capturing: imageExport.isCapturing,
            'capturing-tail': imageExport.isCapturingTail
          }"
          :data-drop-halves="store.isReady() || undefined"
          :style="{ '--diff-zoom': shell.diffZoom }"
        >
          <MatrixRain
            v-if="settings.theme === 'matrix' && !store.isReady() && store.mode !== 'paste'"
            is-filling
          />
          <EditorViews.SnippetDocument
            v-for="tab in snippetTabs"
            v-show="tab.id === tabs.activeId"
            :key="tab.id"
            :tab="tab"
          />
          <ComparisonOutlet :is-snippet-in-front="!!activeSnippetTab" />

          <div class="notice-live" role="status" aria-live="polite">
            <transition name="fade">
              <div v-if="store.notice" class="notice">{{ store.notice }}</div>
            </transition>
          </div>
          <ProposalUndoNotice />

          <DiskChangeNotice :store="store" />
          <AppUpdatedNotice />

          <EditorViews.SnippetShotStage
            v-if="imageExport.snippetStage"
            :stage="imageExport.snippetStage"
          />
        </main>
      </div>
      <TabColumn v-if="settings.tabPlacement === 'right'" side="right" />
    </div>

    <AppDialogs />
    <AppTooltip />
    <TourLayer />

    <transition name="fade">
      <div v-if="isDragActive && !isDiffRegionNeeded" class="drop-overlay">
        <div class="drop-card">{{ $t('app.dropUpToTwo') }}</div>
      </div>
    </transition>
  </div>
</template>

<style scoped src="./Styles/App.css"></style>

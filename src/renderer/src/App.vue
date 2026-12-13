<script setup>
import { computed, onMounted } from 'vue'
import { useDiffStore } from '../../App/Renderer/useDiffStore'
import { comparisonViewerDesk as viewerDesk } from '../../App/Renderer/comparisonViewerDesk'
import {
  DepsDiffViewer,
  DiagramDiffViewer,
  DiffViewer,
  DiskChangeNotice,
  FormatHintBanner,
  PaneLabels,
  StreamedDiffViewer,
  StructureDiffViewer
} from '../../Modules/Comparison/renderer'
import { SnippetShot } from '../../Modules/ImageExport/renderer'
import { MermaidDiagram } from '../../Modules/Comparison/renderer'
import { useImageExportStore } from '../../App/Renderer/useImageExportStore'
import { codeTokenizer } from '../../App/Renderer/codeTokenizer'
import { diagramDesk } from '../../App/Renderer/diagramDesk'
import TourLayer from '../../App/Renderer/OnboardingTourLayer.vue'
import { usePasteToCompareStore } from '../../App/Renderer/usePasteToCompareStore'
import { useCommands } from '../../App/Renderer/useCommands'
import { useTabCycleKeys } from '../../Shared/Ui/useTabCycleKeys'
import { useSettingsStore } from '../../App/Renderer/useSettingsStore'
import { useWindowFileDrop } from '../../App/Renderer/useWindowFileDrop'
import { useSnippetDiffSync } from '../../App/Renderer/snippetComposables'
import { usePasteShortcut } from '../../Shared/Ui/usePasteShortcut'
import { useSessionPersistence } from '../../Modules/Tabs/renderer'
import AppUpdatedNotice from '../../App/Renderer/UpdatedNotice.vue'
import { SpreadsheetDiffViewer } from '../../Modules/Spreadsheet/renderer'
import { gridViewerDesk } from '../../App/Renderer/gridViewerDesk'
import { MergeView } from '../../App/Renderer/mergeViews'
import { useMergeStore } from '../../App/Renderer/useMergeStore'
import StartSurface from '../../App/Renderer/ComparisonStartSurface.vue'
import SnippetDocument from '../../App/Renderer/SnippetDocument.vue'
import { useSnippetTabs } from '../../App/Renderer/useSnippetTabs'
import WaitingForSecond from '../../App/Renderer/WaitingForSecond.vue'
import NyanLane from '../../Shared/Ui/NyanLane.vue'
import MatrixRain from '../../Shared/Ui/MatrixRain.vue'
import PasteInput from '../../App/Renderer/PasteInput.vue'

import AppDialogs from '../../App/Renderer/AppDialogs.vue'
import AppTooltip from '../../App/Renderer/WindowTooltip.vue'
import SavedDiffs from '../../App/Renderer/SavedDiffs.vue'
import TopBar from '../../App/Renderer/TopBar.vue'
import MenuBar from '../../App/Renderer/MenuBar.vue'
import { isMac } from '../../Shared/Ui/isMac'
import { ProposalBar, ProposalUndoNotice } from '../../App/Renderer/claudeViews'
import { ReceivedBar } from '../../App/Renderer/lanViews'
import { useTabsStore } from '../../App/Renderer/useTabsStore'
import { seedFirstRunExamples } from '../../App/Renderer/seedFirstRunExamples'
import { useDiagramWarmup } from '../../App/Renderer/snippetComposables'
import { useUiStore } from '../../App/Renderer/useUiStore'
import { usePresentationKeys } from '../../App/Renderer/usePresentationKeys'
import { useWindowFocusRefresh } from '../../App/Renderer/useWindowFocusRefresh'

const store = useDiffStore()
const merge = useMergeStore()
const ui = useUiStore()
const imageExport = useImageExportStore()
const tabs = useTabsStore()
tabs.init()
const settings = useSettingsStore()

// One side loaded: which one is still wanted.
const missingSide = computed(() => (store.left ? 'right' : 'left'))
const { runFromMenu, runCli } = useCommands()
useTabCycleKeys(runFromMenu)

settings.initTheme()
window.api.onMenuAction((action) => runFromMenu(action))
window.api.onQuickLookOpen((payload) => store.openFromQuickLook(payload))
// Main holds a diffbro command until the restored session is in place (below).
window.api.onCliCommand((command) => runCli(command))
usePasteShortcut(() => usePasteToCompareStore().request())
// Writes only after the session is read back, so a blank window cannot overwrite it.
useSessionPersistence(useTabsStore())
// Mermaid's renderer, pulled in at idle so no first render stops the app.
useDiagramWarmup()
// Restore last session, then let main release a `diffbro` command held for this window.
onMounted(async () => {
  await tabs.restoreSession()
  window.api.cliReady()
})

onMounted(seedFirstRunExamples)

const { activeSnippetTab, snippetTabs } = useSnippetTabs()
// Window-level file drops stand down while a document or pane handles its own.
const dropSuppressed = computed(
  () => !!activeSnippetTab.value || !!ui.textTool || ui.showCryptDialog || store.mode === 'paste'
)
const {
  active: dragActive,
  needsDiffRegion,
  dragKind,
  handlers: dropHandlers
} = useWindowFileDrop(store, dropSuppressed)
useSnippetDiffSync()
usePresentationKeys()
useWindowFocusRefresh()
</script>

<template>
  <div class="app" :class="{ presenting: ui.presenting }" v-on="dropHandlers">
    <!-- Nyan theme only. -->
    <NyanLane v-if="settings.theme === 'nyan'" />
    <MenuBar v-if="!isMac && !ui.presenting" />

    <div class="body">
      <SavedDiffs />
      <!-- The comparison column. The tab strip sits OUTSIDE .content so the
           image export, which photographs .content, still frames only the
           diff. -->
      <div class="pane" data-drop-region="diff">
        <transition name="fade">
          <div v-if="dragActive && needsDiffRegion" class="drop-overlay in-pane">
            <div class="drop-card">
              {{ dragKind === 'diff' ? $t('app.dropADiffTo') : $t('app.dropASnippetTo') }}
            </div>
          </div>
        </transition>
        <TopBar />
        <ProposalBar />
        <ReceivedBar />
        <!-- `capturing` hides the floating chrome that lives INSIDE the region the
           image export photographs. It is a class, not a v-if: removing the
           toast would start its fade-leave transition and the shutter would
           catch it mid-fade. -->
        <main
          class="content"
          data-tour="pane"
          :class="{
            capturing: imageExport.isCapturing,
            'capturing-tail': imageExport.isCapturingTail
          }"
          :data-drop-halves="store.isReady() || undefined"
          :style="{ '--diff-zoom': ui.diffZoom }"
        >
          <!-- Matrix theme: code rain behind the empty state / diff area, only
             while no diff is loaded (it never sits behind a comparison). -->
          <MatrixRain
            v-if="settings.theme === 'matrix' && !store.isReady() && store.mode !== 'paste'"
            is-filling
          />
          <SnippetDocument
            v-for="t in snippetTabs"
            v-show="t.id === tabs.activeId"
            :key="t.id"
            :tab="t"
          />

          <!-- Keyed by file: a second launch arriving while this is open must
               re-seed, not set new text under decorations anchored to the old. -->
          <template v-if="activeSnippetTab"></template>
          <MergeView v-else-if="merge.isOpen" :key="merge.fileName" />
          <PasteInput v-else-if="store.mode === 'paste'" />
          <!-- Content router: pick the viewer by comparable kind. -->
          <template v-else-if="store.isReady()">
            <template v-if="store.comparableKind() === 'text'">
              <FormatHintBanner :store="store" />
              <DiffViewer :desk="viewerDesk" />
            </template>
            <DiagramDiffViewer
              v-else-if="store.comparableKind() === 'diagram'"
              :desk="viewerDesk"
            />
            <DepsDiffViewer v-else-if="store.comparableKind() === 'deps'" :desk="viewerDesk" />
            <StructureDiffViewer v-else-if="store.comparableKind() === 'tree'" :desk="viewerDesk" />
            <StreamedDiffViewer
              v-else-if="store.comparableKind() === 'streamed'"
              :desk="viewerDesk"
            />
            <SpreadsheetDiffViewer v-else :desk="gridViewerDesk">
              <template #labels>
                <PaneLabels class="grid-labels" :store="store" />
              </template>
            </SpreadsheetDiffViewer>
          </template>
          <WaitingForSecond
            v-else-if="store.left || store.right"
            :name="(store.left || store.right).name"
            :missing="missingSide"
            :comparable="store.leftComparable() || store.rightComparable()"
            @pick="store.pick(missingSide)"
          />
          <StartSurface v-else />

          <!-- Notices sit centred over the diff area (anchored to .content). -->
          <transition name="fade">
            <div v-if="store.notice" class="notice">{{ store.notice }}</div>
          </transition>
          <ProposalUndoNotice />

          <DiskChangeNotice :store="store" />
          <AppUpdatedNotice />

          <!-- The photo studio: covers this column while a snippet is shot. -->
          <SnippetShot
            v-if="imageExport.snippetStage"
            :store="imageExport"
            :stage="imageExport.snippetStage"
            :tokenizer="codeTokenizer"
          >
            <template #diagram="drawing">
              <MermaidDiagram :desk="diagramDesk" :debounce="0" v-bind="drawing" />
            </template>
          </SnippetShot>
        </main>
      </div>
    </div>

    <AppDialogs />
    <AppTooltip />
    <TourLayer />

    <transition name="fade">
      <div v-if="dragActive && !needsDiffRegion" class="drop-overlay">
        <div class="drop-card">{{ $t('app.dropUpToTwo') }}</div>
      </div>
    </transition>
  </div>
</template>

<style scoped src="./components/styles/App.css"></style>

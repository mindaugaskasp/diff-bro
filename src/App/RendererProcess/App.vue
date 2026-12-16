<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import {
  DepsDiffViewer,
  DiagramDiffViewer,
  DiffViewer,
  DiskChangeNotice,
  FormatHintBanner,
  MermaidDiagram,
  PaneLabels,
  StreamedDiffViewer,
  StructureDiffViewer
} from '../../Modules/Comparison/renderer'
import { SnippetShot } from '../../Modules/ImageExport/renderer'
import { SpreadsheetDiffViewer } from '../../Modules/Spreadsheet/renderer'
import { useSessionPersistence } from '../../Modules/Tabs/renderer'
import { isMac } from '../../Shared/Ui/Keyboard/isMac'
import MatrixRain from '../../Shared/Ui/Theme/MatrixRain.vue'
import NyanLane from '../../Shared/Ui/Theme/NyanLane.vue'
import { usePasteShortcut } from '../../Shared/Ui/Keyboard/usePasteShortcut'
import { useTabCycleKeys } from '../../Shared/Ui/Keyboard/useTabCycleKeys'
import AppDialogs from './Window/AppDialogs.vue'
import { ProposalBar, ProposalUndoNotice } from './Claude/claudeViews'
import { codeTokenizer } from './ImageExport/codeTokenizer'
import StartSurface from './Comparison/ComparisonStartSurface.vue'
import { comparisonViewerDesk as viewerDesk } from './Comparison/comparisonViewerDesk'
import { diagramDesk } from './Comparison/diagramDesk'
import { gridViewerDesk } from './Spreadsheet/gridViewerDesk'
import { ReceivedBar } from './LAN/lanViews'
import { listenToMain } from './WindowApi/listenToMain'
import MenuBar from './AppMenu/MenuBar.vue'
import { MergeView } from './Merge/mergeViews'
import TourLayer from './Onboarding/OnboardingTourLayer.vue'
import PasteInput from './Comparison/PasteInput.vue'
import SavedDiffs from './Sidebar/SavedDiffs.vue'
import { seedFirstRunExamples } from './Onboarding/seedFirstRunExamples'
import { useDiagramWarmup, useSnippetDiffSync } from './Snippets/snippetComposables'
import SnippetDocument from './Snippets/SnippetDocument.vue'
import TopBar from './Toolbar/TopBar.vue'
import AppUpdatedNotice from './BundleUpdate/UpdatedNotice.vue'
import { useCommands } from './Command/useCommands'
import { useDiffStore } from './Comparison/useDiffStore'
import { useImageExportStore } from './ImageExport/useImageExportStore'
import { useMergeStore } from './Merge/useMergeStore'
import { usePasteToCompareStore } from './Comparison/usePasteToCompareStore'
import { usePresentationKeys } from './Presentation/usePresentationKeys'
import { useSettingsStore } from './Settings/useSettingsStore'
import { useSnippetTabs } from './Tabs/useSnippetTabs'
import { useTabsStore } from './Tabs/useTabsStore'
import { useUiStore } from './Window/useUiStore'
import { useWindowFileDrop } from './Drop/useWindowFileDrop'
import { useWindowFocusRefresh } from './Window/useWindowFocusRefresh'
import WaitingForSecond from './Comparison/WaitingForSecond.vue'
import { useKeptTextViewer } from './Comparison/useKeptTextViewer'
import AppTooltip from './Window/WindowTooltip.vue'

const store = useDiffStore()
const merge = useMergeStore()
const shell = useUiStore()
const imageExport = useImageExportStore()
const tabs = useTabsStore()
tabs.init()
const settings = useSettingsStore()

const missingSide = computed(() => (store.left ? 'right' : 'left'))
const loadedSide = computed(() => store.left ?? store.right)
const { runFromMenu, runCli } = useCommands()
useTabCycleKeys(runFromMenu)

settings.initTheme()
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
const isTextViewerKept = useKeptTextViewer(() => activeSnippetTab.value)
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
          <SnippetDocument
            v-for="tab in snippetTabs"
            v-show="tab.id === tabs.activeId"
            :key="tab.id"
            :tab="tab"
          />

          <template v-if="isTextViewerKept">
            <FormatHintBanner v-if="!activeSnippetTab" :store="store" />
            <DiffViewer
              v-show="!activeSnippetTab"
              :desk="viewerDesk"
              :is-shown="!activeSnippetTab"
            />
          </template>
          <template v-else-if="activeSnippetTab"></template>
          <!-- Keyed by file: a second launch must re-seed, not keep stale decorations. -->
          <MergeView v-else-if="merge.isOpen" :key="merge.fileName" />
          <PasteInput v-else-if="store.mode === 'paste'" />
          <template v-else-if="store.isReady()">
            <DiagramDiffViewer v-if="store.comparableKind() === 'diagram'" :desk="viewerDesk" />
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
            v-else-if="loadedSide"
            :name="loadedSide.name"
            :missing="missingSide"
            :comparable="store.leftComparable() || store.rightComparable()"
            @pick="store.pick(missingSide)"
          />
          <p v-else-if="store.readingSide" class="pane-status">{{ $t('app.waiting.reading') }}</p>
          <StartSurface v-else />

          <div class="notice-live" role="status" aria-live="polite">
            <transition name="fade">
              <div v-if="store.notice" class="notice">{{ store.notice }}</div>
            </transition>
          </div>
          <ProposalUndoNotice />

          <DiskChangeNotice :store="store" />
          <AppUpdatedNotice />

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
      <div v-if="isDragActive && !isDiffRegionNeeded" class="drop-overlay">
        <div class="drop-card">{{ $t('app.dropUpToTwo') }}</div>
      </div>
    </transition>
  </div>
</template>

<style scoped src="./Styles/App.css"></style>

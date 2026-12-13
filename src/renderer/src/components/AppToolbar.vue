<script setup>
// Top bar: keys, display options, document actions. Every action has a menu twin
// (menu.js / MenuBar.vue) and a row in utils/commands.js.
//
// The bar owns almost nothing itself. The four display toggles live behind
// ViewOptionsMenu; the document actions and the overflow they fold into come
// from ToolbarOverflow, both drawing on utils/toolbarActions. That is what keeps
// this file inside its size caps and the width inside the window's minimum.
import { isSnippetTab } from '../../../Modules/Tabs/renderer'
import { computed } from 'vue'
import { MOD } from '../../../Shared/Ui/mod'
import { isMac } from '../../../Shared/Ui/isMac'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import { useImageExportStore } from '../../../App/Renderer/useImageExportStore'
import { ZOOM_DEFAULT, zoomLabel } from '../../../Modules/Comparison/renderer'
import { useConflictsStore } from '../../../App/Renderer/useConflictsStore'
import { useClaudeStore } from '../../../App/Renderer/useClaudeStore'
import { useCommands } from '../../../App/Renderer/useCommands'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import ToolbarOverflow from './ToolbarOverflow.vue'
import { ViewOptionsMenu } from '../../../Modules/Comparison/renderer'
import { NotificationBell } from '../../../App/Renderer/lanViews'

const store = useDiffStore()
const ui = useUiStore()
const imageExport = useImageExportStore()
const conflicts = useConflictsStore()
const claude = useClaudeStore()
const { run } = useCommands()
const tabs = useTabsStore()
const onSnippet = computed(() => isSnippetTab(tabs.activeTab))

// Only while the comparison is NOT at its resting size: an unzoomed diff has
// nothing to say, and a permanent "100%" would spend width the bar does not have
// to tell the reader that nothing has happened.
const zoomed = computed(() => (ui.diffZoom === ZOOM_DEFAULT ? null : zoomLabel(ui.diffZoom)))

// A plain snapshot, not the store: toolbarActions is pure, and passing it the
// store would let a row reach for anything.
const actionState = computed(() => ({
  isStreamed: store.isStreamed(),
  hasUnsavedWork: store.hasUnsavedWork(),
  canSave: store.canSave(),
  isReady: store.isReady(),
  comparableKind: store.comparableKind(),
  isSavedDiff: store.isSavedDiff(),
  isPaste: store.mode === 'paste',
  canExportImage: imageExport.canExport(),
  isSpreadsheet: store.isSpreadsheet(),
  isProposal: !!claude.reviewing[tabs.activeId]
}))
</script>

<template>
  <header class="toolbar">
    <!-- Change counts live in the status band under the panes (DiffViewer), in
         the same words the diagram diff uses. -->
    <div class="options">
      <div class="group">
        <!-- The way back to the conflicts list while git is still walking, for
             when there is no merge view on screen carrying its own chip. -->
        <button
          v-if="conflicts.isLive && conflicts.isWalk()"
          class="btn btn-sm"
          :data-tip="$t('merge.reopenTip')"
          data-testid="toolbar-conflicts"
          @click="conflicts.show()"
        >
          <AppIcon name="git-merge" />
          {{ $t('merge.conflictsLeft', conflicts.remaining()) }}
        </button>
        <button
          v-if="zoomed && !onSnippet"
          class="btn btn-sm zoom-level"
          :data-tip="$t('appToolbar.tips.resetZoom', { mod: MOD })"
          :aria-label="$t('appToolbar.resetZoom')"
          @click="ui.zoomDiff(0)"
        >
          {{ zoomed }}
        </button>
        <!-- Only with something to present: entering on an empty pane hides
             every control and leaves a blank screen with no visible way back. -->
        <button
          v-if="store.isReady() || onSnippet"
          class="btn btn-sm btn-square"
          data-testid="toolbar-present"
          :aria-label="$t('appToolbar.presentation')"
          :data-tip="$t('appToolbar.tips.presentation', { mod: MOD })"
          @click="run('toggle-presentation')"
        >
          <AppIcon name="maximize" />
        </button>
        <ViewOptionsMenu v-if="!onSnippet" :store="store" />
      </div>
      <span class="divider" />
      <div id="toolbar-doc-actions" class="group doc-actions" />
      <ToolbarOverflow v-if="!onSnippet" :state="actionState" />
      <NotificationBell />
      <button
        v-if="isMac"
        class="btn btn-sm btn-square"
        data-testid="toolbar-settings"
        :aria-label="$t('appToolbar.settings')"
        :data-tip="$t('appToolbar.tips.settings', { mod: MOD })"
        @click="run('settings')"
      >
        <AppIcon name="settings" />
      </button>
    </div>
  </header>
</template>

<style scoped src="./styles/AppToolbar.css"></style>

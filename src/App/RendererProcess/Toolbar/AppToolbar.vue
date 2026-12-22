<script setup lang="ts">
// Top bar: keys, display options, document actions. Every action has a menu twin
// and a row in the command registry. The display toggles live behind
// ViewOptionsMenu and the document actions in ToolbarOverflow, which keeps the
// bar inside the window's minimum width.
import { computed } from 'vue'
import {
  ViewOptionsMenu,
  ZOOM_DEFAULT,
  pasteAction,
  zoomLabel
} from '../../../Modules/Comparison/renderer'
import { isSnippetTab } from '../../../Modules/Tabs/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { isMac } from '../../../Shared/Ui/Keyboard/isMac'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { NotificationBell } from '../LAN/lanViews'
import ToolbarOverflow from './ToolbarOverflow.vue'
import { useClaudeStore } from '../Claude/useClaudeStore'
import { useCommands } from '../Command/useCommands'
import { useConflictsStore } from '../Merge/useConflictsStore'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useImageExportStore } from '../ImageExport/useImageExportStore'
import { useMergeStore } from '../Merge/useMergeStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useUiStore } from '../Window/useUiStore'

const store = useDiffStore()
const shell = useUiStore()
const imageExport = useImageExportStore()
const conflicts = useConflictsStore()
const claude = useClaudeStore()
const { run } = useCommands()
const tabs = useTabsStore()
const merge = useMergeStore()
const isOnSnippet = computed(() => isSnippetTab(tabs.activeTab))
// The start screen has nothing for the comparison's controls to act on.
const hasComparison = computed(
  () =>
    store.left !== null ||
    store.right !== null ||
    store.readingSide !== null ||
    store.mode === 'paste' ||
    merge.isOpen
)
const isComparing = computed(() => !isOnSnippet.value && hasComparison.value)

// Only off the resting size: a permanent "100%" would spend width the bar
// does not have to say nothing has happened.
const zoomed = computed(() => (shell.diffZoom === ZOOM_DEFAULT ? null : zoomLabel(shell.diffZoom)))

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
  isProposal: Boolean(claude.reviewing[tabs.activeId ?? ''])
}))
// A mode, so it stands with the controls that change what is on screen.
const paste = computed(() => (isComparing.value ? pasteAction(actionState.value) : null))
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
          v-if="zoomed && !isOnSnippet"
          class="btn btn-sm zoom-level"
          :data-tip="$t('appToolbar.tips.resetZoom', { mod: MOD })"
          :aria-label="$t('appToolbar.resetZoom')"
          @click="shell.zoomDiff(0)"
        >
          {{ zoomed }}
        </button>
        <!-- Only with something to present: entering on an empty pane hides
             every control and leaves a blank screen with no visible way back. -->
        <button
          v-if="store.isReady() || isOnSnippet"
          class="btn btn-sm btn-square"
          data-testid="toolbar-present"
          :aria-label="$t('appToolbar.presentation')"
          :data-tip="$t('appToolbar.tips.presentation', { mod: MOD })"
          @click="run('toggle-presentation')"
        >
          <AppIcon name="maximize" />
        </button>
        <ViewOptionsMenu v-if="isComparing" :store="store" />
        <button
          v-if="paste"
          class="btn btn-sm btn-square"
          :class="{ active: paste.isActive }"
          :data-action="paste.id"
          :data-tip="$t(paste.tipKey, { mod: MOD })"
          :aria-label="$t(paste.labelKey)"
          @click="run(paste.id)"
        >
          <AppIcon :name="paste.icon" />
        </button>
      </div>
      <span class="divider" />
      <div id="toolbar-doc-actions" class="group doc-actions" />
      <ToolbarOverflow v-if="isComparing && !merge.isOpen" :state="actionState" />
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

<style scoped src="./Styles/AppToolbar.css"></style>

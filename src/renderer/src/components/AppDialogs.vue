<script setup>
// Every modal, mounted in one place; each is driven by its own store state.
import PresentationExit from '../../../App/Renderer/PresentationExit.vue'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { DiffImageDialog } from '../../../Modules/ImageExport/renderer'
import { useImageExportStore } from '../../../App/Renderer/useImageExportStore'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { fillDesk } from '../../../App/Renderer/snippetDesks'
import { useVaultStore } from '../../../App/Renderer/useVaultStore'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import { useErrorStore } from '../../../App/Renderer/useErrorStore'
import ErrorReportDialog from '../../../App/Renderer/ErrorReportDialog.vue'
import { usePasteToCompareStore } from '../../../App/Renderer/usePasteToCompareStore'
import { useOpenWithStore } from '../../../App/Renderer/useOpenWithStore'
import { diagramDesk } from '../../../App/Renderer/diagramDesk'
import {
  CliBlockedDialog,
  ComparePromptDialog,
  MermaidViewerDialog,
  PasteConfirmDialog,
  ReplaceDiffDialog
} from '../../../Modules/Comparison/renderer'
import SaveDiffDialog from '../../../App/Renderer/SaveDiffDialog.vue'
import TextToolDialog from '../../../App/Renderer/TextToolDialog.vue'
import EncryptDecryptDialog from '../../../App/Renderer/EncryptDecryptDialog.vue'
import {
  SnippetColorMenu,
  SnippetDeleteDialog,
  SnippetFillDialog
} from '../../../Modules/Snippets/renderer'
import SnippetPassphraseDialog from '../../../App/Renderer/SnippetPassphraseDialog.vue'
import { DeleteDiffDialog } from '../../../App/Renderer/vaultViews'
import RetagDiffDialog from '../../../App/Renderer/SnippetsRetagDiffDialog.vue'
import { TabCloseDialog, TabEvictDialog } from '../../../Modules/Tabs/renderer'
import { ConfigBackupDialog } from '../../../Modules/Backup/renderer'
import { useConfigBackupStore } from '../../../App/Renderer/useConfigBackupStore'
import SettingsDialog from '../../../App/Renderer/SettingsDialog.vue'
import { KeyboardShortcutsDialog } from '../../../Modules/Settings/renderer'
import { MOD } from '../../../Shared/Ui/mod'
import { isMac } from '../../../Shared/Ui/isMac'
import CommandPalette from '../../../App/Renderer/CommandPalette.vue'
import {
  AddTrustedKeyDialog,
  RemoveTrustedKeyDialog,
  RotateKeyDialog,
  ShareDiffDialog,
  SendFailedDialog,
  ShareKeyDialog,
  TrustedKeysDialog
} from '../../../App/Renderer/sharingViews'
import { EmailHandoffDialog } from '../../../Modules/Mail/renderer'
import { useEmailStore } from '../../../App/Renderer/useEmailStore'
import { ConflictsDialog } from '../../../App/Renderer/mergeViews'
import { useConflictsStore } from '../../../App/Renderer/useConflictsStore'
import { PairingDialogs } from '../../../App/Renderer/lanViews'
import { useShareStore } from '../../../App/Renderer/useShareStore'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'

const store = useDiffStore()

const ui = useUiStore()
const settings = useSettingsStore()
const share = useShareStore()
const email = useEmailStore()
const imageExport = useImageExportStore()
const configBackup = useConfigBackupStore()
const tabs = useTabsStore()
const paste = usePasteToCompareStore()
const snippets = useSnippetStore()
const vault = useVaultStore()
const errors = useErrorStore()
const conflicts = useConflictsStore()
const openWith = useOpenWithStore()
</script>

<template>
  <PresentationExit v-if="ui.presenting" />
  <SaveDiffDialog v-if="store.showSaveDialog" />
  <ReplaceDiffDialog v-if="store.pendingReplace || store.pendingPick" :store="store" />
  <ShareDiffDialog v-if="share.entryId || share.draft || share.snippet" />
  <SendFailedDialog v-if="share.sendFailure" />
  <EmailHandoffDialog v-if="email.draft" :store="email" />
  <DiffImageDialog v-if="imageExport.picture" :store="imageExport" :picture="imageExport.picture" />
  <TrustedKeysDialog v-if="share.isTrustedOpen" />
  <RemoveTrustedKeyDialog v-if="share.pendingRemoval" />
  <ShareKeyDialog v-if="share.isKeyDialogOpen" />
  <RotateKeyDialog v-if="share.isRotateOpen" />
  <ConfigBackupDialog v-if="configBackup.mode" :store="configBackup" />
  <SettingsDialog v-if="ui.showSettingsDialog" />
  <KeyboardShortcutsDialog
    v-if="ui.showShortcutsDialog"
    :store="settings"
    :mod="MOD"
    :is-mac="isMac"
    @close="ui.showShortcutsDialog = false"
  />
  <CommandPalette v-if="ui.showCommandPalette" />
  <MermaidViewerDialog
    v-if="ui.mermaidView"
    :desk="diagramDesk"
    :view="ui.mermaidView"
    @close="ui.closeMermaid()"
  />
  <AddTrustedKeyDialog v-if="share.pendingKey" />
  <TextToolDialog v-if="ui.textTool" :key="ui.textTool" :tool="ui.textTool" />
  <EncryptDecryptDialog v-if="ui.showCryptDialog" />
  <SnippetColorMenu
    v-if="ui.rowColorMenu"
    :store="snippets"
    :anchor="ui.rowColorMenu"
    @close="ui.rowColorMenu = null"
  />
  <SnippetPassphraseDialog v-if="snippets.pendingExport || snippets.isImportPending" />
  <SnippetDeleteDialog v-if="snippets.pendingDelete" :store="snippets" />
  <SnippetFillDialog v-if="snippets.pendingFill" :store="snippets" :desk="fillDesk" />
  <DeleteDiffDialog v-if="vault.pendingDelete" />
  <RetagDiffDialog v-if="vault.pendingRetag" />
  <TabCloseDialog v-if="tabs.pendingClose" :store="tabs" />
  <TabEvictDialog v-if="tabs.pendingEvict" :store="tabs" />
  <ErrorReportDialog v-if="errors.visible" />
  <PasteConfirmDialog
    v-if="paste.prompt"
    :is-overwrite="paste.prompt === 'overwrite'"
    @confirm="paste.prompt === 'overwrite' ? paste.confirmOverwrite() : paste.confirmEnter()"
    @cancel="paste.cancel()"
  />
  <CliBlockedDialog v-if="store.cliBlocked" :store="store" />
  <ConflictsDialog v-if="conflicts.isOpen" />
  <ComparePromptDialog
    v-if="openWith.prompt"
    :prompt="openWith.prompt"
    @choose="openWith.choose($event)"
  />
  <PairingDialogs />
</template>

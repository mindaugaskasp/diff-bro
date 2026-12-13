<script setup lang="ts">
import { ConfigBackupDialog } from '../../Modules/Backup/renderer'
import {
  CliBlockedDialog,
  ComparePromptDialog,
  MermaidViewerDialog,
  PasteConfirmDialog,
  ReplaceDiffDialog
} from '../../Modules/Comparison/renderer'
import { DiffImageDialog } from '../../Modules/ImageExport/renderer'
import { EmailHandoffDialog } from '../../Modules/Mail/renderer'
import { KeyboardShortcutsDialog } from '../../Modules/Settings/renderer'
import {
  SnippetColorMenu,
  SnippetDeleteDialog,
  SnippetFillDialog
} from '../../Modules/Snippets/renderer'
import { TabCloseDialog, TabEvictDialog } from '../../Modules/Tabs/renderer'
import { isMac } from '../../Shared/Ui/isMac'
import { MOD } from '../../Shared/Ui/mod'
import CommandPalette from './CommandPalette.vue'
import { diagramDesk } from './diagramDesk'
import EncryptDecryptDialog from './EncryptDecryptDialog.vue'
import ErrorReportDialog from './ErrorReportDialog.vue'
import { PairingDialogs } from './lanViews'
import { ConflictsDialog } from './mergeViews'
import PresentationExit from './PresentationExit.vue'
import SaveDiffDialog from './SaveDiffDialog.vue'
import SettingsDialog from './SettingsDialog.vue'
import {
  AddTrustedKeyDialog,
  RemoveTrustedKeyDialog,
  RotateKeyDialog,
  SendFailedDialog,
  ShareDiffDialog,
  ShareKeyDialog,
  TrustedKeysDialog
} from './sharingViews'
import { fillDesk } from './snippetDesks'
import SnippetPassphraseDialog from './SnippetPassphraseDialog.vue'
import RetagDiffDialog from './SnippetsRetagDiffDialog.vue'
import TextToolDialog from './TextToolDialog.vue'
import { useConfigBackupStore } from './useConfigBackupStore'
import { useConflictsStore } from './useConflictsStore'
import { useDiffStore } from './useDiffStore'
import { useEmailStore } from './useEmailStore'
import { useErrorStore } from './useErrorStore'
import { useImageExportStore } from './useImageExportStore'
import { useOpenWithStore } from './useOpenWithStore'
import { usePasteToCompareStore } from './usePasteToCompareStore'
import { useSettingsStore } from './useSettingsStore'
import { useShareStore } from './useShareStore'
import { useSnippetStore } from './useSnippetStore'
import { useTabsStore } from './useTabsStore'
import { useUiStore } from './useUiStore'
import { useVaultStore } from './useVaultStore'
import { DeleteDiffDialog } from './vaultViews'

const store = useDiffStore()
const shell = useUiStore()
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
  <PresentationExit v-if="shell.presenting" />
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
  <SettingsDialog v-if="shell.showSettingsDialog" />
  <KeyboardShortcutsDialog
    v-if="shell.showShortcutsDialog"
    :store="settings"
    :mod="MOD"
    :is-mac="isMac"
    @close="shell.showShortcutsDialog = false"
  />
  <CommandPalette v-if="shell.showCommandPalette" />
  <MermaidViewerDialog
    v-if="shell.mermaidView"
    :desk="diagramDesk"
    :view="shell.mermaidView"
    @close="shell.closeMermaid()"
  />
  <AddTrustedKeyDialog v-if="share.pendingKey" />
  <TextToolDialog v-if="shell.textTool" :key="shell.textTool" :tool="shell.textTool" />
  <EncryptDecryptDialog v-if="shell.showCryptDialog" />
  <SnippetColorMenu
    v-if="shell.rowColorMenu"
    :store="snippets"
    :anchor="shell.rowColorMenu"
    @close="shell.rowColorMenu = null"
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

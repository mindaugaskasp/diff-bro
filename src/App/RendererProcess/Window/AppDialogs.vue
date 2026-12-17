<script setup lang="ts">
import { ConfigBackupDialog } from '../../../Modules/Backup/renderer'
import {
  CliBlockedDialog,
  ComparePromptDialog,
  MermaidViewerDialog,
  PasteConfirmDialog,
  ReplaceDiffDialog
} from '../../../Modules/Comparison/renderer'
import { DiffImageDialog } from '../../../Modules/ImageExport/renderer'
import { EmailHandoffDialog } from '../../../Modules/Mail/renderer'
import { KeyboardShortcutsDialog } from '../../../Modules/Settings/renderer'
import { SnippetDeleteDialog, SnippetFillDialog } from '../../../Modules/Snippets/renderer'
import { TabCloseDialog, TabEvictDialog } from '../../../Modules/Tabs/renderer'
import { isMac } from '../../../Shared/Ui/Keyboard/isMac'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import CommandPalette from '../Command/CommandPalette.vue'
import { diagramDesk } from '../Comparison/diagramDesk'
import EncryptDecryptDialog from '../TextTools/EncryptDecryptDialog.vue'
import ErrorReportDialog from '../ErrorLog/ErrorReportDialog.vue'
import PresentationExit from '../Presentation/PresentationExit.vue'
import SaveDiffDialog from '../Vault/SaveDiffDialog.vue'
import SavedDiffRowMenu from '../Vault/SavedDiffRowMenu.vue'
import {
  AddTrustedKeyDialog,
  RemoveTrustedKeyDialog,
  SendFailedDialog,
  ShareKeyDialog
} from '../Sharing/sharingViews'
import { fillDesk } from '../Snippets/snippetDesks'
import SnippetPassphraseDialog from '../Snippets/SnippetPassphraseDialog.vue'
import SnippetRowMenu from '../Snippets/SnippetRowMenu.vue'
import RetagDiffDialog from '../Snippets/SnippetsRetagDiffDialog.vue'
import TextToolDialog from '../TextTools/TextToolDialog.vue'
import { lazyDialogs as LazyDialogs } from './lazyDialogs'
import { useConfigBackupStore } from '../Backup/useConfigBackupStore'
import { useConflictsStore } from '../Merge/useConflictsStore'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useEmailStore } from '../Mail/useEmailStore'
import { useErrorStore } from '../ErrorLog/useErrorStore'
import { useImageExportStore } from '../ImageExport/useImageExportStore'
import { useOpenWithStore } from '../Comparison/useOpenWithStore'
import { usePasteToCompareStore } from '../Comparison/usePasteToCompareStore'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useShareStore } from '../Sharing/useShareStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useUiStore } from './useUiStore'
import { useVaultStore } from '../Vault/useVaultStore'
import { DeleteDiffDialog } from '../Vault/vaultViews'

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
  <LazyDialogs.ShareDiffDialog v-if="share.entryId || share.draft || share.snippet" />
  <SendFailedDialog v-if="share.sendFailure" />
  <EmailHandoffDialog v-if="email.draft" :store="email" />
  <DiffImageDialog
    v-if="imageExport.picture || imageExport.isPending"
    :store="imageExport"
    :picture="imageExport.picture"
  />
  <LazyDialogs.TrustedKeysDialog v-if="share.isTrustedOpen" />
  <RemoveTrustedKeyDialog v-if="share.pendingRemoval" />
  <ShareKeyDialog v-if="share.isKeyDialogOpen" />
  <LazyDialogs.RotateKeyDialog v-if="share.isRotateOpen" />
  <ConfigBackupDialog v-if="configBackup.mode" :store="configBackup" />
  <LazyDialogs.SettingsDialog v-if="shell.showSettingsDialog" />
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
  <SnippetRowMenu
    v-if="shell.rowMenu?.kind === 'snippet'"
    :anchor="shell.rowMenu"
    @close="shell.rowMenu = null"
  />
  <SavedDiffRowMenu
    v-if="shell.rowMenu?.kind === 'diff'"
    :anchor="shell.rowMenu"
    @close="shell.rowMenu = null"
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
  <LazyDialogs.ConflictsDialog v-if="conflicts.isOpen" />
  <ComparePromptDialog
    v-if="openWith.prompt"
    :prompt="openWith.prompt"
    @choose="openWith.choose($event)"
  />
  <LazyDialogs.PairingDialogs />
</template>

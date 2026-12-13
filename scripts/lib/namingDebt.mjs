// Measured once on 2026-12-10, then only ever lowered.
// `node scripts/check-naming-debt.mjs --retighten` lowers numbers and drops cleared files.
/** @type {Record<string, number>} */
export const NAMING_DEBT = {
  'src/renderer/src/App.vue': 1,
  'src/renderer/src/components/AppDialogs.vue': 1,
  'src/renderer/src/components/AppToolbar.vue': 1,
  'src/renderer/src/components/BackupSettings.vue': 4,
  'src/renderer/src/components/CommandPalette.vue': 3,
  'src/renderer/src/components/DiffsPanel.vue': 2,
  'src/renderer/src/components/EncryptDecryptDialog.vue': 3,
  'src/renderer/src/components/ExternalDiffsSection.vue': 5,
  'src/renderer/src/components/GitToolSettings.vue': 2,
  'src/renderer/src/components/LogSettings.vue': 3,
  'src/renderer/src/components/MenuBar.vue': 2,
  'src/renderer/src/components/QuickLookCompose.vue': 2,
  'src/renderer/src/components/SavedDiffRow.vue': 7,
  'src/renderer/src/components/SavedDiffs.vue': 1,
  'src/renderer/src/components/SavedDiffsSection.vue': 6,
  'src/renderer/src/components/SettingsDialog.vue': 1,
  'src/renderer/src/components/SnippetDocument.vue': 3,
  'src/renderer/src/components/SnippetEditorActions.vue': 1,
  'src/renderer/src/components/SnippetHistoryPanel.vue': 5,
  'src/renderer/src/components/SnippetNameHint.vue': 1,
  'src/renderer/src/components/SnippetPassphraseDialog.vue': 2,
  'src/renderer/src/components/SnippetRow.vue': 3,
  'src/renderer/src/components/SnippetStatusBar.vue': 1,
  'src/renderer/src/components/SnippetsPanel.vue': 8,
  'src/renderer/src/components/StorageSettings.vue': 1,
  'src/renderer/src/components/TagTree.vue': 3,
  'src/renderer/src/components/TextToolDialog.vue': 2,
  'src/renderer/src/components/ToolbarOverflow.vue': 4,
  'tests/setup.js': 5
}

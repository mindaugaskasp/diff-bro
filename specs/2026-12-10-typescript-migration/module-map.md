# Module map

**Signed off 2026-12-10** (D46). The maintainer delegated the file-by-file
review: the assignments below stand, and the files marked **check** are settled
in their module's own iteration by the rules in D46.

Every legacy file under `src/` (705, from dependency-cruiser's graph on 2026-12-10;
what already lives under `src/Shared`, `src/Modules` and `src/App` is not listed)
assigned to a module, `App` or `Shared`.

How each row was decided, in the last column:

- **plan table**: the file name matches the proposed module map in the plan.
- **slice**: it lives in a feature slice that maps to one module.
- **uses only X**: of the modules, it imports code from X alone. A component
  or composable belongs to the module whose code it uses; who imports it says
  little, because `App.vue` imports the whole tree.
- **shell: composes N modules**: it draws on four or more modules, so it is
  the app shell and goes to `App/Renderer`, the one place allowed to import
  several modules.
- **check: uses A ×3, B ×1** or **uses only A, but imported by B**: it couples
  two or three modules. It is listed under the one it uses most. When that
  module converts, the other dependency is inverted: a port in `Shared/Ports`,
  a prop or slot, or a command in the registry.
- **uses no module; …**: generic code. One importing module owns it; several
  make it `Shared`.
- **nothing imports it**: decided when its neighbours convert.

The layer is a first guess from what the file imports (a Node or Electron
import means Infrastructure; a pure renderer helper means Domain) and is
settled per module in that module's own iteration, step 1 of the module loop.

| module | files |
| --- | --- |
| `App` | 63 |
| `Backup` | 8 |
| `Claude` | 26 |
| `Cli` | 15 |
| `Clipboard` | 6 |
| `Comparison` | 101 |
| `ImageExport` | 14 |
| `LAN` | 50 |
| `Mail` | 7 |
| `Merge` | 31 |
| `Onboarding` | 31 |
| `QuickLook` | 10 |
| `Runner` | 22 |
| `Settings` | 49 |
| `Shared` | 74 |
| `Sharing` | 38 |
| `Snippets` | 46 |
| `Spreadsheet` | 18 |
| `Tabs` | 29 |
| `TextTools` | 53 |
| `Vault` | 14 |

## App (63)

| file | layer | decided by |
| --- | --- | --- |
| `main/bundleUpdate.js` | Main | plan table |
| `main/bundleVersion.js` | Main | plan table |
| `main/env.js` | Main | plan table |
| `main/index.js` | Main | plan table |
| `main/issueUrl.js` | Main | plan table |
| `main/launchGuard.js` | Main | plan table |
| `main/linkPolicy.js` | Main | plan table |
| `main/links.js` | Main | plan table |
| `main/menu.js` | Main | plan table |
| `main/menuSections.js` | Main | plan table |
| `main/presentation.js` | Main | plan table |
| `main/security.js` | Main | plan table |
| `main/smoke.js` | Main | plan table |
| `main/startSteps.js` | Main | plan table |
| `main/tray.js` | Main | plan table |
| `main/trayCore.js` | Main | plan table |
| `main/window.js` | Main | plan table |
| `main/windowStateSaver.js` | Main | plan table |
| `preload/index.js` | Preload | plan table |
| `renderer/src/App.vue` | Renderer | plan table |
| `renderer/src/components/AppDialogs.vue` | Renderer | shell: composes 17 modules (TextTools, Snippets, Comparison, Settings, Tabs, Vault, Backup, Mail, ImageExport, LAN, Merge, Sharing, QuickLook, Onboarding, Claude, Runner, Cli) |
| `renderer/src/components/AppToolbar.vue` | Renderer | shell: composes 10 modules (Comparison, Tabs, Backup, ImageExport, LAN, Merge, Sharing, Settings, Snippets, Claude) |
| `renderer/src/components/CommandPalette.vue` | Renderer | shell: composes 11 modules (Comparison, Backup, ImageExport, LAN, Merge, Sharing, Settings, Snippets, Tabs, QuickLook, TextTools) |
| `renderer/src/components/DiffsPanel.vue` | Renderer | shell: composes 8 modules (Snippets, Comparison, Tabs, Vault, Claude, Sharing, Settings, ImageExport) |
| `renderer/src/components/EncryptDecryptDialog.vue` | Renderer | shell: composes 12 modules (Snippets, Tabs, Comparison, Vault, Onboarding, Sharing, Backup, ImageExport, LAN, Merge, Settings, TextTools) |
| `renderer/src/components/ExternalDiffsSection.vue` | Renderer | shell: composes 7 modules (Snippets, Comparison, Vault, Sharing, Settings, Tabs, ImageExport) |
| `renderer/src/components/HomeDeleteButton.vue` | Renderer | shell: composes 10 modules (Comparison, Snippets, Vault, Backup, ImageExport, LAN, Merge, Sharing, Settings, Tabs) |
| `renderer/src/components/HomePanel.vue` | Renderer | shell: composes 11 modules (TextTools, Comparison, Snippets, Vault, Backup, ImageExport, LAN, Merge, Sharing, Settings, Tabs) |
| `renderer/src/components/MenuBar.vue` | Renderer | shell: composes 9 modules (Comparison, Backup, ImageExport, LAN, Merge, Sharing, Settings, Snippets, Tabs) |
| `renderer/src/components/PasteInput.vue` | Renderer | shell: composes 11 modules (Snippets, Tabs, Comparison, Onboarding, Sharing, Backup, ImageExport, LAN, Merge, Settings, Vault) |
| `renderer/src/components/PresentationExit.vue` | Renderer | shell: composes 9 modules (Comparison, Backup, ImageExport, LAN, Merge, Sharing, Settings, Snippets, Tabs) |
| `renderer/src/components/QuickLook.vue` | Renderer | shell: composes 6 modules (TextTools, QuickLook, Snippets, Comparison, Settings, Cli) |
| `renderer/src/components/QuickLookCompose.vue` | Renderer | shell: composes 4 modules (TextTools, Comparison, Snippets, Cli) |
| `renderer/src/components/SaveDiffDialog.vue` | Renderer | shell: composes 6 modules (Snippets, Comparison, Tabs, Vault, Sharing, Settings) |
| `renderer/src/components/SavedDiffRow.vue` | Renderer | shell: composes 7 modules (Snippets, Comparison, Settings, Tabs, Vault, ImageExport, Sharing) |
| `renderer/src/components/SavedDiffs.vue` | Renderer | shell: composes 12 modules (Snippets, TextTools, Comparison, Claude, Tabs, Vault, Sharing, Settings, ImageExport, Backup, LAN, Merge) |
| `renderer/src/components/SavedDiffsSection.vue` | Renderer | shell: composes 7 modules (Snippets, Comparison, Tabs, Vault, Settings, ImageExport, Sharing) |
| `renderer/src/components/SettingsDialog.vue` | Renderer | shell: composes 9 modules (Settings, Comparison, Tabs, Mail, Onboarding, Claude, LAN, Runner, Cli) |
| `renderer/src/components/SnippetDocument.vue` | Renderer | shell: composes 16 modules (Comparison, TextTools, Snippets, Settings, Tabs, ImageExport, Onboarding, Sharing, Backup, LAN, Merge, Vault, Runner, Cli, Clipboard, Claude) |
| `renderer/src/components/SnippetEditorActions.vue` | Renderer | shell: composes 8 modules (LAN, Sharing, Comparison, Clipboard, TextTools, Claude, Snippets, Tabs) |
| `renderer/src/components/SnippetPassphraseDialog.vue` | Renderer | shell: composes 4 modules (Vault, Comparison, Snippets, Settings) |
| `renderer/src/components/SnippetRow.vue` | Renderer | shell: composes 4 modules (Snippets, Settings, Comparison, Claude) |
| `renderer/src/components/SnippetsMoreMenu.vue` | Renderer | shell: composes 9 modules (Comparison, Backup, ImageExport, LAN, Merge, Sharing, Settings, Snippets, Tabs) |
| `renderer/src/components/SnippetsPanel.vue` | Renderer | shell: composes 10 modules (Snippets, Claude, Comparison, Settings, Backup, ImageExport, LAN, Merge, Sharing, Tabs) |
| `renderer/src/components/TextToolDialog.vue` | Renderer | shell: composes 4 modules (TextTools, Settings, Snippets, Comparison) |
| `renderer/src/components/ToolbarOverflow.vue` | Renderer | shell: composes 9 modules (Comparison, Backup, ImageExport, LAN, Merge, Sharing, Settings, Snippets, Tabs) |
| `renderer/src/components/TopBar.vue` | Renderer | shell: composes 10 modules (Tabs, Comparison, Snippets, Backup, ImageExport, LAN, Merge, Sharing, Settings, Claude) |
| `renderer/src/composables/useCommands.js` | Renderer | shell: composes 9 modules (Comparison, Backup, ImageExport, LAN, Merge, Sharing, Settings, Snippets, Tabs) |
| `renderer/src/composables/useFileDrop.js` | Renderer | shell: composes 11 modules (Snippets, Tabs, Comparison, Onboarding, Sharing, Backup, ImageExport, LAN, Merge, Settings, Vault) |
| `renderer/src/composables/useHomeActions.js` | Renderer | shell: composes 10 modules (Comparison, Snippets, Vault, Backup, ImageExport, LAN, Merge, Sharing, Settings, Tabs) |
| `renderer/src/composables/useSaveDiffTarget.js` | Renderer | shell: composes 4 modules (Comparison, Tabs, Vault, Snippets) |
| `renderer/src/composables/useSnippetDocMenu.js` | Renderer | shell: composes 4 modules (LAN, Sharing, Comparison, Clipboard) |
| `renderer/src/composables/useSnippetDraft.js` | Renderer | shell: composes 4 modules (Snippets, Comparison, ImageExport, Settings) |
| `renderer/src/composables/useSnippetFileDrop.js` | Renderer | shell: composes 11 modules (Comparison, Snippets, Tabs, Onboarding, Sharing, Backup, ImageExport, LAN, Merge, Settings, Vault) |
| `renderer/src/errorHandlers.js` | Renderer | plan table |
| `renderer/src/main.js` | Renderer | plan table |
| `renderer/src/menuSecurity.js` | Renderer | plan table |
| `renderer/src/menus.js` | Renderer | plan table |
| `renderer/src/stores/errorStore.js` | Renderer | plan table |
| `renderer/src/stores/uiStore.js` | Renderer | plan table |
| `renderer/src/updateRecovery.js` | Renderer | plan table |
| `renderer/src/utils/commandPalette.js` | Renderer | plan table |
| `renderer/src/utils/commands.js` | Renderer | plan table |

## Backup (8)

| file | layer | decided by |
| --- | --- | --- |
| `main/autoBackup.js` | Infrastructure | plan table |
| `main/backupRoute.js` | Infrastructure | plan table |
| `main/backupZip.js` | Infrastructure | plan table |
| `main/configBackup.js` | Infrastructure | plan table |
| `renderer/src/features/configBackup/components/ConfigBackupDialog.vue` | Renderer | slice configBackup |
| `renderer/src/features/configBackup/configBackupStore.js` | Renderer | slice configBackup |
| `renderer/src/features/configBackup/index.js` | Renderer | slice configBackup |
| `renderer/src/stores/settingsBackup.js` | Renderer | plan table |

## Claude (26)

| file | layer | decided by |
| --- | --- | --- |
| `main/claude.js` | Infrastructure | plan table |
| `main/claudeConnect.js` | Infrastructure | plan table |
| `main/claudeConnectCore.js` | Infrastructure | plan table |
| `main/claudeFiles.js` | Infrastructure | plan table |
| `main/claudeSetup.js` | Domain or Application | plan table |
| `main/mcp.js` | Infrastructure | plan table |
| `main/mcpGrant.js` | Infrastructure | plan table |
| `main/mcpHandover.js` | Domain or Application | plan table |
| `main/mcpInput.js` | Domain or Application | plan table |
| `main/mcpLibrary.js` | Domain or Application | plan table |
| `main/mcpProtocol.js` | Domain or Application | plan table |
| `main/mcpResources.js` | Domain or Application | plan table |
| `main/mcpTools.js` | Domain or Application | plan table |
| `renderer/src/components/SidebarNav.vue` | Renderer | **check**: uses Claude ×1, Settings ×1 |
| `renderer/src/composables/useSidebarNavKeys.js` | Renderer | uses no module; only Claude imports it |
| `renderer/src/features/claude/claudeStore.js` | Renderer | slice claude |
| `renderer/src/features/claude/components/ClaudeActivity.vue` | Renderer | slice claude |
| `renderer/src/features/claude/components/ClaudeAppRow.vue` | Renderer | slice claude |
| `renderer/src/features/claude/components/ClaudeSettings.vue` | Renderer | slice claude |
| `renderer/src/features/claude/components/ClaudeSetup.vue` | Renderer | slice claude |
| `renderer/src/features/claude/components/ProposalBar.vue` | Renderer | slice claude |
| `renderer/src/features/claude/components/ProposalUndoNotice.vue` | Renderer | slice claude |
| `renderer/src/features/claude/components/ProposalsDiscardAllDialog.vue` | Renderer | slice claude |
| `renderer/src/features/claude/components/ProposalsGroup.vue` | Renderer | slice claude |
| `renderer/src/features/claude/index.js` | Renderer | slice claude |
| `renderer/src/utils/claudeLink.js` | Domain | plan table |

## Cli (15)

| file | layer | decided by |
| --- | --- | --- |
| `main/cli.js` | Domain or Application | plan table |
| `main/cliDraft.js` | Infrastructure | plan table |
| `main/cliIo.js` | Domain or Application | plan table |
| `main/cliNames.js` | Domain or Application | plan table |
| `main/cliPrompt.js` | Domain or Application | plan table |
| `main/cliRoute.js` | Infrastructure | plan table |
| `main/cliShim.js` | Infrastructure | plan table |
| `main/cliTerm.js` | Domain or Application | plan table |
| `main/shellQuote.js` | Domain or Application | plan table |
| `renderer/src/components/CliSettings.vue` | Renderer | **check**: uses only Cli, but imported by Settings |
| `renderer/src/composables/useNameComplete.js` | Renderer | **check**: uses only Cli, but imported by Snippets |
| `renderer/src/utils/cliCommand.js` | Domain | plan table |
| `renderer/src/utils/nameComplete.js` | Domain | plan table |
| `shared-legacy/cliCommands.js` | Domain | plan table |
| `shared-legacy/nameComplete.js` | Domain | plan table |

## Clipboard (6)

| file | layer | decided by |
| --- | --- | --- |
| `main/clipboard.js` | Infrastructure | plan table |
| `main/clipboardCopy.js` | Infrastructure | plan table |
| `main/clipboardFiles.js` | Domain or Application | plan table |
| `main/clipboardStage.js` | Infrastructure | plan table |
| `main/clipboardWrite.js` | Domain or Application | plan table |
| `renderer/src/utils/copyAsFile.js` | Domain | plan table |

## Comparison (101)

| file | layer | decided by |
| --- | --- | --- |
| `main/decodeText.js` | Domain or Application | plan table |
| `main/files.js` | Infrastructure | plan table |
| `main/hashDiff.js` | Domain or Application | plan table |
| `main/hashing.js` | Infrastructure | plan table |
| `main/lineIndex.js` | Domain or Application | plan table |
| `main/lineIndexCore.js` | Domain or Application | plan table |
| `main/openFileBatch.js` | Domain or Application | plan table |
| `main/streamWindow.js` | Domain or Application | plan table |
| `main/streamedDiff.js` | Infrastructure | plan table |
| `renderer/src/adapters/index.js` | Domain | plan table |
| `renderer/src/adapters/streamedAdapter.js` | Domain | plan table |
| `renderer/src/adapters/structureAdapter.js` | Domain | plan table |
| `renderer/src/adapters/textAdapter.js` | Domain | plan table |
| `renderer/src/components/CliBlockedDialog.vue` | Renderer | **check**: uses Comparison ×1, Settings ×1 |
| `renderer/src/components/DepsDiffViewer.vue` | Renderer | uses only Comparison |
| `renderer/src/components/DepsStatusBand.vue` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/components/DiagramChangeRegister.vue` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/components/DiagramDiffViewer.vue` | Renderer | **check**: uses Comparison ×6, Settings ×1 |
| `renderer/src/components/DiffViewer.vue` | Renderer | **check**: uses Comparison ×5, Settings ×4, Tabs ×1 |
| `renderer/src/components/DiskChangeNotice.vue` | Renderer | uses only Comparison |
| `renderer/src/components/FormatHintBanner.vue` | Renderer | uses only Comparison |
| `renderer/src/components/LanguageSelect.vue` | Renderer | **check**: uses only Comparison, but imported by TextTools |
| `renderer/src/components/MermaidDiagram.vue` | Renderer | **check**: uses Comparison ×1, Settings ×1 |
| `renderer/src/components/MermaidPreview.vue` | Renderer | **check**: uses Comparison ×1, Settings ×1 |
| `renderer/src/components/MermaidViewerDialog.vue` | Renderer | **check**: uses Comparison ×1, Settings ×1 |
| `renderer/src/components/PaneLabels.vue` | Renderer | **check**: uses only Comparison, but imported by Settings |
| `renderer/src/components/ReplaceDiffDialog.vue` | Renderer | **check**: uses Comparison ×1, Settings ×1 |
| `renderer/src/components/SheetTabBar.vue` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/components/SnippetStatusBar.vue` | Renderer | **check**: uses Comparison ×3, Snippets ×2, Settings ×1 |
| `renderer/src/components/SpreadsheetDiffViewer.vue` | Renderer | **check**: uses Comparison ×4, Spreadsheet ×2 |
| `renderer/src/components/SpreadsheetStatusBand.vue` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/components/StreamedDiffViewer.vue` | Renderer | uses only Comparison |
| `renderer/src/components/StreamedMarker.vue` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/components/StructureDiffViewer.vue` | Renderer | uses only Comparison |
| `renderer/src/components/ToolLines.vue` | Renderer | **check**: uses only Comparison, but imported by TextTools |
| `renderer/src/components/ViewOptionsMenu.vue` | Renderer | uses only Comparison |
| `renderer/src/composables/useCaptureRegion.js` | Renderer | **check**: uses only Comparison, but imported by ImageExport |
| `renderer/src/composables/useCopyAsFile.js` | Renderer | **check**: uses only Comparison, but imported by LAN |
| `renderer/src/composables/useFullScreen.js` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/composables/useKeyColumns.js` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/composables/useMermaid.js` | Renderer | **check**: uses only Comparison, but imported by Snippets |
| `renderer/src/composables/usePreviewResize.js` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/composables/useQuickLookCompose.js` | Renderer | **check**: uses Comparison ×1, QuickLook ×1, Snippets ×1 |
| `renderer/src/composables/useResizable.js` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/composables/useSessionPersistence.js` | Renderer | **check**: uses Comparison ×1, Tabs ×1 |
| `renderer/src/composables/useSnippetFormat.js` | Renderer | **check**: uses Comparison ×1, TextTools ×1 |
| `renderer/src/composables/useSpreadsheetDiff.js` | Renderer | **check**: uses Comparison ×1, Spreadsheet ×1 |
| `renderer/src/composables/useStreamedDiff.js` | Renderer | uses only Comparison |
| `renderer/src/composables/useToleranceChoice.js` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/composables/useVirtualRows.js` | Renderer | uses only Comparison |
| `renderer/src/composables/useWindowFocusRefresh.js` | Renderer | **check**: uses Comparison ×1, Settings ×1 |
| `renderer/src/composables/useZoomPan.js` | Renderer | uses no module; only Comparison imports it |
| `renderer/src/features/openWith/components/ComparePromptDialog.vue` | Renderer | slice openWith |
| `renderer/src/features/openWith/index.js` | Renderer | slice openWith |
| `renderer/src/features/openWith/openWithStore.js` | Renderer | slice openWith |
| `renderer/src/features/pasteToCompare/components/PasteConfirmDialog.vue` | Renderer | slice pasteToCompare |
| `renderer/src/features/pasteToCompare/index.js` | Renderer | slice pasteToCompare |
| `renderer/src/features/pasteToCompare/pasteToCompareStore.js` | Renderer | slice pasteToCompare |
| `renderer/src/monaco-mermaid.js` | Renderer | plan table |
| `renderer/src/stores/diffCopy.js` | Renderer | plan table |
| `renderer/src/stores/diffStore.js` | Renderer | plan table |
| `renderer/src/utils/changeRegister.js` | Domain | plan table |
| `renderer/src/utils/contentStats.js` | Domain | plan table |
| `renderer/src/utils/detectLanguage.js` | Renderer | plan table |
| `renderer/src/utils/diagramDiff.js` | Domain | plan table |
| `renderer/src/utils/diagramFocus.js` | Domain | plan table |
| `renderer/src/utils/diagramModel.js` | Domain | plan table |
| `renderer/src/utils/diagramUnion.js` | Domain | plan table |
| `renderer/src/utils/diffEditorOptions.js` | Domain | plan table |
| `renderer/src/utils/diffHtml.js` | Domain | plan table |
| `renderer/src/utils/diffRowTags.js` | Domain | plan table |
| `renderer/src/utils/diffScroller.js` | Domain | plan table |
| `renderer/src/utils/diffStats.js` | Domain | plan table |
| `renderer/src/utils/diffZoom.js` | Domain | plan table |
| `renderer/src/utils/findReplace.js` | Domain | uses no module; only Comparison imports it |
| `renderer/src/utils/formatBanner.js` | Domain | uses no module; only Comparison imports it |
| `renderer/src/utils/lines.js` | Domain | plan table |
| `renderer/src/utils/lockfile/composer.js` | Domain | plan table |
| `renderer/src/utils/lockfile/go.js` | Domain | plan table |
| `renderer/src/utils/lockfile/lockDiff.js` | Domain | plan table |
| `renderer/src/utils/lockfile/lockPair.js` | Domain | plan table |
| `renderer/src/utils/lockfile/npm.js` | Domain | plan table |
| `renderer/src/utils/lockfile/parse.js` | Domain | plan table |
| `renderer/src/utils/lockfile/pnpm.js` | Domain | plan table |
| `renderer/src/utils/lockfile/yarn.js` | Domain | plan table |
| `renderer/src/utils/mermaid.js` | Renderer | plan table |
| `renderer/src/utils/openWithFlow.js` | Renderer | plan table |
| `renderer/src/utils/openWithRouting.js` | Domain | plan table |
| `renderer/src/utils/openedFileDraft.js` | Domain | plan table |
| `renderer/src/utils/previewHeight.js` | Domain | uses no module; only Comparison imports it |
| `renderer/src/utils/resizeRect.js` | Domain | uses no module; only Comparison imports it |
| `renderer/src/utils/sideText.js` | Domain | plan table |
| `renderer/src/utils/streamRows.js` | Domain | plan table |
| `renderer/src/utils/streamedLimits.js` | Domain | plan table |
| `renderer/src/utils/structuralDiff.js` | Domain | plan table |
| `renderer/src/utils/structurePair.js` | Domain | plan table |
| `renderer/src/utils/structureRows.js` | Domain | plan table |
| `renderer/src/utils/svgNaturalWidth.js` | Domain | uses no module; only Comparison imports it |
| `renderer/src/utils/toolbarActions.js` | Domain | uses only Comparison |
| `renderer/src/utils/virtualRows.js` | Domain | plan table |
| `shared-legacy/unifiedDiff.js` | Domain | plan table |

## ImageExport (14)

| file | layer | decided by |
| --- | --- | --- |
| `main/captureRect.js` | Domain or Application | plan table |
| `main/diffImage.js` | Infrastructure | plan table |
| `main/exportTarget.js` | Domain or Application | plan table |
| `main/stitchBitmap.js` | Domain or Application | plan table |
| `renderer/src/components/AppTooltip.vue` | Renderer | uses only ImageExport |
| `renderer/src/components/SnippetCode.vue` | Renderer | uses no module; only ImageExport imports it |
| `renderer/src/composables/useHighlightedCode.js` | Renderer | uses no module; only ImageExport imports it |
| `renderer/src/features/imageExport/components/DiffImageDialog.vue` | Renderer | slice imageExport |
| `renderer/src/features/imageExport/components/SnippetShot.vue` | Renderer | slice imageExport |
| `renderer/src/features/imageExport/imageExportStore.js` | Renderer | slice imageExport |
| `renderer/src/features/imageExport/index.js` | Renderer | slice imageExport |
| `renderer/src/utils/captureTarget.js` | Domain | plan table |
| `renderer/src/utils/highlight.js` | Domain | uses no module; only ImageExport imports it |
| `renderer/src/utils/shutter.js` | Domain | plan table |

## LAN (50)

| file | layer | decided by |
| --- | --- | --- |
| `main/lan/acks.js` | Infrastructure | plan table |
| `main/lan/computerName.js` | Domain or Application | plan table |
| `main/lan/discovery.js` | Infrastructure | plan table |
| `main/lan/dnsSd.js` | Domain or Application | plan table |
| `main/lan/frames.js` | Domain or Application | plan table |
| `main/lan/itemReceiver.js` | Domain or Application | plan table |
| `main/lan/itemsIpc.js` | Infrastructure | plan table |
| `main/lan/lan.js` | Infrastructure | plan table |
| `main/lan/lanInbox.js` | Infrastructure | plan table |
| `main/lan/lanIpc.js` | Infrastructure | plan table |
| `main/lan/lanItems.js` | Domain or Application | plan table |
| `main/lan/lanSettings.js` | Domain or Application | plan table |
| `main/lan/lanStore.js` | Infrastructure | plan table |
| `main/lan/pairing.js` | Infrastructure | plan table |
| `main/lan/pairingCode.js` | Infrastructure | plan table |
| `main/lan/pairingIpc.js` | Infrastructure | plan table |
| `main/lan/peerName.js` | Domain or Application | plan table |
| `main/lan/peers.js` | Domain or Application | plan table |
| `main/lan/pendingNotices.js` | Infrastructure | plan table |
| `main/lan/privateAddress.js` | Infrastructure | plan table |
| `main/lan/rateLimit.js` | Domain or Application | plan table |
| `main/lan/revoke.js` | Infrastructure | plan table |
| `main/lan/revokeIpc.js` | Infrastructure | plan table |
| `main/lan/server.js` | Infrastructure | plan table |
| `preload/lanApi.js` | Domain or Application | plan table |
| `renderer/src/composables/useCopiedFlag.js` | Renderer | uses no module; only LAN imports it |
| `renderer/src/composables/useCountdown.js` | Renderer | uses no module; only LAN imports it |
| `renderer/src/features/lan/components/AddCodeDialog.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/ConfirmCodeDialog.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/ItemOfferDialog.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/NetworkSettings.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/NotificationBell.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/NotificationCard.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/NotificationList.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/PairingDialogs.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/PairingResultDialog.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/ReceivedBar.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/RevokedDialog.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/ShowCodeDialog.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/SilenceMenu.vue` | Renderer | slice lan |
| `renderer/src/features/lan/components/StopSharingDialog.vue` | Renderer | slice lan |
| `renderer/src/features/lan/index.js` | Renderer | slice lan |
| `renderer/src/features/lan/itemActions.js` | Renderer | slice lan |
| `renderer/src/features/lan/lanStore.js` | Renderer | slice lan |
| `renderer/src/features/lan/pairingResult.js` | Renderer | slice lan |
| `renderer/src/features/lan/peerVersion.js` | Renderer | slice lan |
| `renderer/src/features/lan/silenceChoices.js` | Renderer | slice lan |
| `renderer/src/utils/countdown.js` | Domain | uses no module; only LAN imports it |
| `shared-legacy/lanProtocol.js` | Domain | plan table |
| `shared-legacy/pairingCodeText.js` | Domain | plan table |

## Mail (7)

| file | layer | decided by |
| --- | --- | --- |
| `main/mail.js` | Infrastructure | plan table |
| `main/mailAddress.js` | Domain or Application | plan table |
| `main/mailto.js` | Domain or Application | plan table |
| `renderer/src/features/email/components/EmailHandoffDialog.vue` | Renderer | slice email |
| `renderer/src/features/email/components/EmailSettings.vue` | Renderer | slice email |
| `renderer/src/features/email/emailStore.js` | Renderer | slice email |
| `renderer/src/features/email/index.js` | Renderer | slice email |

## Merge (31)

| file | layer | decided by |
| --- | --- | --- |
| `main/conflictList.js` | Infrastructure | plan table |
| `main/conflictSession.js` | Infrastructure | plan table |
| `main/gitCliFiles.js` | Infrastructure | plan table |
| `main/gitMergeTool.js` | Domain or Application | plan table |
| `main/gitRepo.js` | Infrastructure | plan table |
| `main/gitRevisionArg.js` | Domain or Application | plan table |
| `main/gitTool.js` | Infrastructure | plan table |
| `main/gitToolMark.js` | Domain or Application | plan table |
| `main/mergeGuards.js` | Domain or Application | plan table |
| `main/mergeInputs.js` | Infrastructure | plan table |
| `main/mergeRoute.js` | Infrastructure | plan table |
| `main/mergeSession.js` | Infrastructure | plan table |
| `renderer/src/features/merge/components/ConflictRow.vue` | Renderer | slice merge |
| `renderer/src/features/merge/components/ConflictsDialog.vue` | Renderer | slice merge |
| `renderer/src/features/merge/components/MergeActions.vue` | Renderer | slice merge |
| `renderer/src/features/merge/components/MergeTakeOverlay.vue` | Renderer | slice merge |
| `renderer/src/features/merge/components/MergeView.vue` | Renderer | slice merge |
| `renderer/src/features/merge/conflictsStore.js` | Renderer | slice merge |
| `renderer/src/features/merge/index.js` | Renderer | slice merge |
| `renderer/src/features/merge/mergeDecorations.js` | Renderer | slice merge |
| `renderer/src/features/merge/mergeEdits.js` | Renderer | slice merge |
| `renderer/src/features/merge/mergeGutter.js` | Renderer | slice merge |
| `renderer/src/features/merge/mergePaneOps.js` | Renderer | slice merge |
| `renderer/src/features/merge/mergeStore.js` | Renderer | slice merge |
| `renderer/src/features/merge/mergeTakeOverlay.js` | Renderer | slice merge |
| `renderer/src/features/merge/mergeWords.js` | Renderer | slice merge |
| `renderer/src/features/merge/threeWay.js` | Renderer | slice merge |
| `renderer/src/features/merge/useMergeKeys.js` | Renderer | slice merge |
| `renderer/src/features/merge/useMergePaneSizes.js` | Renderer | slice merge |
| `renderer/src/features/merge/useMergePanes.js` | Renderer | slice merge |
| `renderer/src/utils/mergeConflicts.js` | Domain | plan table |

## Onboarding (31)

| file | layer | decided by |
| --- | --- | --- |
| `main/demoContent.js` | Domain or Application | plan table |
| `main/demoFiles.js` | Infrastructure | plan table |
| `renderer/src/components/StartSurface.vue` | Renderer | **check**: uses Onboarding ×1, Comparison ×1, Snippets ×1 |
| `renderer/src/features/onboarding/coachPlacement.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/CoachMark.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/DailyTipCard.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/ReleaseTourCard.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/SampleFileChips.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/TargetRing.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/TipCopy.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/TipShowMe.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/TourDoneCard.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/TourLayer.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/TourRow.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/components/ToursSettings.vue` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/index.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/onboardingPersist.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/onboardingStore.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tipPrep.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tipSchedule.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tips.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tourExamples.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tourPlan.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tourPrep.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tourRegistry.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tourSample.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/tourWatchers.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/useDailyTip.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/useReleaseOffer.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/useTipShowMe.js` | Renderer | slice onboarding |
| `renderer/src/features/onboarding/useTourStep.js` | Renderer | slice onboarding |

## QuickLook (10)

| file | layer | decided by |
| --- | --- | --- |
| `main/quickLook.js` | Infrastructure | plan table |
| `main/quickLookCore.js` | Domain or Application | plan table |
| `main/quickLookFocus.js` | Infrastructure | plan table |
| `renderer/src/composables/useQuickLook.js` | Renderer | **check**: uses QuickLook ×3, Snippets ×2, Comparison ×1 |
| `renderer/src/composables/useQuickLookHandoff.js` | Renderer | uses no module; only QuickLook imports it |
| `renderer/src/composables/useQuickLookResults.js` | Renderer | **check**: uses QuickLook ×2, Snippets ×1 |
| `renderer/src/quicklook.js` | Renderer | plan table |
| `renderer/src/utils/quickLook.js` | Domain | plan table |
| `renderer/src/utils/quickLookCommands.js` | Domain | plan table |
| `renderer/src/utils/quickLookRow.js` | Domain | plan table |

## Runner (22)

| file | layer | decided by |
| --- | --- | --- |
| `main/curlCommand.js` | Domain or Application | plan table |
| `main/runner.js` | Infrastructure | plan table |
| `main/runnerConfig.js` | Infrastructure | plan table |
| `main/runnerCore.js` | Infrastructure | plan table |
| `main/runnerDetect.js` | Infrastructure | plan table |
| `main/runnerProgram.js` | Infrastructure | plan table |
| `main/runnerRuns.js` | Infrastructure | plan table |
| `main/runnerSettings.js` | Infrastructure | plan table |
| `renderer/src/features/runner/components/LanguageRow.vue` | Renderer | slice runner |
| `renderer/src/features/runner/components/LanguagesSettings.vue` | Renderer | slice runner |
| `renderer/src/features/runner/components/ProgramMenu.vue` | Renderer | slice runner |
| `renderer/src/features/runner/components/RunButton.vue` | Renderer | slice runner |
| `renderer/src/features/runner/components/RunGutterButton.vue` | Renderer | slice runner |
| `renderer/src/features/runner/components/RunPane.vue` | Renderer | slice runner |
| `renderer/src/features/runner/index.js` | Renderer | slice runner |
| `renderer/src/features/runner/programField.js` | Renderer | slice runner |
| `renderer/src/features/runner/runDetails.js` | Renderer | slice runner |
| `renderer/src/features/runner/runRange.js` | Renderer | slice runner |
| `renderer/src/features/runner/runnerStore.js` | Renderer | slice runner |
| `renderer/src/features/runner/useProgramField.js` | Renderer | slice runner |
| `renderer/src/features/runner/useRunGutter.js` | Renderer | slice runner |
| `renderer/src/features/runner/useSnippetRun.js` | Renderer | slice runner |

## Settings (49)

| file | layer | decided by |
| --- | --- | --- |
| `renderer/src/components/BackupSettings.vue` | Renderer | **check**: uses only Settings, but imported by Tabs |
| `renderer/src/components/BaseDialog.vue` | Renderer | **check**: uses only Settings, but imported by Backup, Claude, Comparison, ImageExport, LAN, Mail, Merge, Sharing, Snippets, Tabs, TextTools, Vault |
| `renderer/src/components/DesktopSettings.vue` | Renderer | uses only Settings |
| `renderer/src/components/EditorTextSetting.vue` | Renderer | **check**: uses Settings ×2, Comparison ×1 |
| `renderer/src/components/ErrorReportDialog.vue` | Renderer | **check**: uses only Settings, but imported by TextTools |
| `renderer/src/components/KeyboardShortcutsDialog.vue` | Renderer | **check**: uses only Settings, but imported by TextTools |
| `renderer/src/components/SettingsAppearance.vue` | Renderer | **check**: uses Settings ×4, Comparison ×1 |
| `renderer/src/components/SettingsBehaviour.vue` | Renderer | uses only Settings |
| `renderer/src/components/SettingsLimits.vue` | Renderer | uses only Settings |
| `renderer/src/components/SettingsUnsavedDialog.vue` | Renderer | uses only Settings |
| `renderer/src/components/ShortcutCapture.vue` | Renderer | uses only Settings |
| `renderer/src/components/SidebarEdge.vue` | Renderer | **check**: uses only Settings, but imported by Snippets |
| `renderer/src/components/SingleFileView.vue` | Renderer | **check**: uses Settings ×4, Comparison ×1 |
| `renderer/src/components/SnippetFormatConfirm.vue` | Renderer | **check**: uses only Settings, but imported by Comparison |
| `renderer/src/components/SnippetHistoryPanel.vue` | Renderer | **check**: uses Settings ×4, Comparison ×3, Snippets ×3 |
| `renderer/src/components/SnippetNameHint.vue` | Renderer | **check**: uses Settings ×1, Snippets ×1 |
| `renderer/src/components/TagSection.vue` | Renderer | uses no module; only Settings imports it |
| `renderer/src/components/TagTree.vue` | Renderer | **check**: uses Settings ×1, Snippets ×1 |
| `renderer/src/components/TemplateTagsPopover.vue` | Renderer | **check**: uses Settings ×1, Snippets ×1 |
| `renderer/src/components/ThemeTile.vue` | Renderer | uses no module; only Settings imports it |
| `renderer/src/components/ToolEpoch.vue` | Renderer | **check**: uses Settings ×2, TextTools ×1 |
| `renderer/src/components/WaitingForSecond.vue` | Renderer | **check**: uses Settings ×4, Comparison ×2 |
| `renderer/src/composables/useDialogResize.js` | Renderer | uses no module; only Settings imports it |
| `renderer/src/composables/useEditorText.js` | Renderer | **check**: uses Settings ×2, Comparison ×1 |
| `renderer/src/composables/useFirstRunExamples.js` | Renderer | **check**: uses Settings ×1, Snippets ×1 |
| `renderer/src/composables/useHistoryResize.js` | Renderer | uses no module; only Settings imports it |
| `renderer/src/composables/useHoverReveal.js` | Renderer | uses no module; only Settings imports it |
| `renderer/src/composables/useMonacoDiffPane.js` | Renderer | **check**: uses Settings ×4, Comparison ×3 |
| `renderer/src/composables/useMonacoInput.js` | Renderer | **check**: uses Settings ×4, Comparison ×1 |
| `renderer/src/composables/useMonacoTheme.js` | Renderer | **check**: uses only Settings, but imported by Comparison, Merge |
| `renderer/src/composables/useRowTags.js` | Renderer | **check**: uses only Settings, but imported by Snippets |
| `renderer/src/composables/useSettingsDraft.js` | Renderer | **check**: uses Settings ×2, Mail ×1, Onboarding ×1 |
| `renderer/src/composables/useSettingsNav.js` | Renderer | uses only Settings |
| `renderer/src/composables/useTagSections.js` | Renderer | uses no module; only Settings imports it |
| `renderer/src/composables/useVersionPair.js` | Renderer | uses no module; only Settings imports it |
| `renderer/src/stores/editorFontStore.js` | Renderer | plan table |
| `renderer/src/stores/settingsSidebar.js` | Renderer | plan table |
| `renderer/src/stores/settingsStore.js` | Renderer | plan table |
| `renderer/src/utils/byteSize.js` | Domain | uses no module; only Settings imports it |
| `renderer/src/utils/dialogResize.js` | Domain | uses no module; only Settings imports it |
| `renderer/src/utils/editorFonts.js` | Domain | plan table |
| `renderer/src/utils/fieldHint.js` | Domain | uses no module; only Settings imports it |
| `renderer/src/utils/historyWidth.js` | Domain | uses no module; only Settings imports it |
| `renderer/src/utils/indentStyle.js` | Domain | uses no module; only Settings imports it |
| `renderer/src/utils/monacoTheme.js` | Domain | uses no module; only Settings imports it |
| `renderer/src/utils/settingsDefaults.js` | Renderer | plan table |
| `renderer/src/utils/settingsNav.js` | Domain | plan table |
| `renderer/src/utils/shortcuts.js` | Domain | uses no module; only Settings imports it |
| `renderer/src/utils/themes.js` | Renderer | plan table |

## Shared (74)

| file | layer | decided by |
| --- | --- | --- |
| `main/i18n.js` | I18n | plan table |
| `main/logFormat.js` | ? | plan table |
| `main/logRedact.js` | ? | plan table |
| `main/logger.js` | ? | plan table |
| `renderer/src/assets/nyanCat.js` | ? | plan table |
| `renderer/src/components/ActionMenu.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/AppIcon.vue` | Ui | uses no module; imported by Claude, Comparison, ImageExport, LAN, Mail, Merge, Onboarding, Runner, Settings, Sharing, Snippets, Spreadsheet, Tabs, TextTools and generic code |
| `renderer/src/components/DiffsWhoseSwitch.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/FormatToolbar.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/GitToolSettings.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/JiraInline.vue` | Ui | uses no module; imported by TextTools |
| `renderer/src/components/LogSettings.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/MatrixRain.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/MenuList.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/NyanLane.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/QuickLookFooter.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/QuickLookSearch.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/SectionHeader.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/SegmentedControl.vue` | Ui | uses no module; imported by Claude, Comparison, Settings, TextTools |
| `renderer/src/components/SettingToggle.vue` | Ui | uses no module; imported by Claude, LAN, Mail, Onboarding, Runner, Settings, Tabs and generic code |
| `renderer/src/components/SettingsNav.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/ShowInFolderButton.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/components/SidebarNotice.vue` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useArmedAction.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useBackdropClose.js` | Ui | uses no module; imported by Comparison, Settings and generic code |
| `renderer/src/composables/useCopyFeedback.js` | Ui | uses no module; imported by Comparison, ImageExport, Runner, Settings, TextTools and generic code |
| `renderer/src/composables/useDataDir.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useFormatConfirm.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useHighlightedInput.js` | Ui | uses no module; imported by TextTools and generic code |
| `renderer/src/composables/useLauncherFocus.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useMatrixRain.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useNewRowMarker.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/usePasteShortcut.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/usePopover.js` | Ui | uses no module; imported by Comparison, Runner, Snippets, Spreadsheet and generic code |
| `renderer/src/composables/usePresentationKeys.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useQuickLookKeys.js` | Ui | uses no module; imported by QuickLook, TextTools and generic code |
| `renderer/src/composables/useRowReorder.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useSidebarResize.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useSnippetEditorView.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useSnippetFindKeys.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useTabCycleKeys.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useTextareaMarkup.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/composables/useToolDraft.js` | Ui | uses no module; imported by Comparison, Settings, TextTools and generic code |
| `renderer/src/composables/useToolOutput.js` | Ui | uses no module; imported by Comparison, TextTools and generic code |
| `renderer/src/composables/useToolbarOverflow.js` | Ui | uses no module; imported only by App or generic code |
| `renderer/src/i18n/index.js` | I18n | plan table |
| `renderer/src/icons.js` | ? | plan table |
| `renderer/src/keys.js` | ? | plan table |
| `renderer/src/monaco-setup.js` | ? | plan table |
| `renderer/src/persist.js` | ? | plan table |
| `renderer/src/prism-setup.js` | ? | plan table |
| `renderer/src/styles/base.css` | Ui | plan table |
| `renderer/src/styles/monaco.css` | Ui | plan table |
| `renderer/src/styles/themes.css` | Ui | plan table |
| `renderer/src/styles/tokens.css` | Ui | plan table |
| `renderer/src/styles/ui.css` | Ui | plan table |
| `renderer/src/types.js` | ? | plan table |
| `renderer/src/utils/accelerator.js` | ? | uses no module; imported by Onboarding, Settings |
| `renderer/src/utils/barFit.js` | ? | uses no module; imported only by App or generic code |
| `renderer/src/utils/findKeys.js` | ? | uses no module; imported only by App or generic code |
| `renderer/src/utils/miniHighlight.js` | ? | uses no module; imported by TextTools and generic code |
| `renderer/src/utils/pasteNames.js` | ? | uses no module; imported by Comparison and generic code |
| `renderer/src/utils/props.js` | ? | plan table |
| `renderer/src/utils/relativeTime.js` | ? | uses no module; imported by Claude, Settings, Sharing and generic code |
| `renderer/src/utils/rowColor.js` | ? | uses no module; imported by Snippets and generic code |
| `renderer/src/utils/rowKind.js` | ? | uses no module; imported by QuickLook and generic code |
| `renderer/src/utils/rowOrder.js` | ? | uses no module; imported by Snippets, Vault |
| `renderer/src/utils/sidebarRecent.js` | ? | uses no module; imported only by App or generic code |
| `renderer/src/utils/sidebarWidth.js` | ? | uses no module; imported only by App or generic code |
| `renderer/src/utils/viewChrome.js` | ? | uses no module; imported by Comparison and generic code |
| `shared-legacy/i18n/en-XA.json` | I18n | plan table |
| `shared-legacy/i18n/en.json` | I18n | plan table |
| `shared-legacy/i18n/index.js` | I18n | plan table |
| `shared-legacy/shortcuts.js` | ? | plan table |

## Sharing (38)

| file | layer | decided by |
| --- | --- | --- |
| `main/identityEvents.js` | Domain or Application | plan table |
| `main/keyExchange.js` | Infrastructure | plan table |
| `main/keyText.js` | Domain or Application | plan table |
| `main/sealing.js` | Infrastructure | plan table |
| `main/sealingTtl.js` | Domain or Application | plan table |
| `main/share.js` | Infrastructure | plan table |
| `main/shareCore.js` | Domain or Application | plan table |
| `main/shareExport.js` | Infrastructure | plan table |
| `main/snippetSealing.js` | Infrastructure | plan table |
| `main/trustedKeys.js` | Infrastructure | plan table |
| `renderer/src/components/KeyIdenticon.vue` | Renderer | uses only Sharing |
| `renderer/src/composables/useRecipientPicker.js` | Renderer | uses only Sharing |
| `renderer/src/features/share/components/AddTrustedKeyDialog.vue` | Renderer | slice share |
| `renderer/src/features/share/components/KeyNameHint.vue` | Renderer | slice share |
| `renderer/src/features/share/components/KeysPanel.vue` | Renderer | slice share |
| `renderer/src/features/share/components/NearbyPeople.vue` | Renderer | slice share |
| `renderer/src/features/share/components/RecipientPicker.vue` | Renderer | slice share |
| `renderer/src/features/share/components/RemoveTrustedKeyDialog.vue` | Renderer | slice share |
| `renderer/src/features/share/components/RotateKeyDialog.vue` | Renderer | slice share |
| `renderer/src/features/share/components/SendFailedDialog.vue` | Renderer | slice share |
| `renderer/src/features/share/components/ShareActions.vue` | Renderer | slice share |
| `renderer/src/features/share/components/ShareDiffDialog.vue` | Renderer | slice share |
| `renderer/src/features/share/components/ShareKeyDialog.vue` | Renderer | slice share |
| `renderer/src/features/share/components/TrustedKeyList.vue` | Renderer | slice share |
| `renderer/src/features/share/components/TrustedKeyRow.vue` | Renderer | slice share |
| `renderer/src/features/share/components/TrustedKeysDialog.vue` | Renderer | slice share |
| `renderer/src/features/share/index.js` | Renderer | slice share |
| `renderer/src/features/share/keyExchangeActions.js` | Renderer | slice share |
| `renderer/src/features/share/keysActions.js` | Renderer | slice share |
| `renderer/src/features/share/lanSendActions.js` | Renderer | slice share |
| `renderer/src/features/share/shareStore.js` | Renderer | slice share |
| `renderer/src/features/share/useKeyName.js` | Renderer | slice share |
| `renderer/src/features/share/useShareNetwork.js` | Renderer | slice share |
| `renderer/src/utils/identicon.js` | Domain | plan table |
| `renderer/src/utils/recipientSearch.js` | Domain | plan table |
| `renderer/src/utils/shareEntry.js` | Renderer | plan table |
| `renderer/src/utils/shareErrors.js` | Domain | plan table |
| `shared-legacy/keyName.js` | Domain | plan table |

## Snippets (46)

| file | layer | decided by |
| --- | --- | --- |
| `main/snippets.js` | Infrastructure | plan table |
| `renderer/src/components/QuickLookResults.vue` | Renderer | **check**: uses Snippets ×1, QuickLook ×1 |
| `renderer/src/components/RetagDiffDialog.vue` | Renderer | **check**: uses Snippets ×2, Vault ×1, Settings ×1 |
| `renderer/src/components/RowMeta.vue` | Renderer | uses only Snippets |
| `renderer/src/components/SidebarSearch.vue` | Renderer | uses only Snippets |
| `renderer/src/components/SnippetColorMenu.vue` | Renderer | **check**: uses Snippets ×2, Tabs ×1 |
| `renderer/src/components/SnippetDeleteDialog.vue` | Renderer | **check**: uses Snippets ×1, Settings ×1 |
| `renderer/src/components/SnippetDocumentHead.vue` | Renderer | **check**: uses Snippets ×4, Cli ×1, Settings ×1 |
| `renderer/src/components/SnippetFillDialog.vue` | Renderer | **check**: uses Snippets ×3, Comparison ×1, Settings ×1 |
| `renderer/src/components/SnippetNameField.vue` | Renderer | **check**: uses Snippets ×1, Cli ×1 |
| `renderer/src/components/SnippetSecretMask.vue` | Renderer | **check**: uses only Snippets, but imported by Comparison, Settings |
| `renderer/src/components/TagChipRow.vue` | Renderer | uses only Snippets |
| `renderer/src/components/TagChipsField.vue` | Renderer | uses only Snippets |
| `renderer/src/components/TagGlyph.vue` | Renderer | uses no module; only Snippets imports it |
| `renderer/src/components/TagManagePopover.vue` | Renderer | uses only Snippets |
| `renderer/src/components/TagOverflowPopover.vue` | Renderer | uses no module; only Snippets imports it |
| `renderer/src/composables/useDiagramWarmup.js` | Renderer | **check**: uses Snippets ×1, Comparison ×1 |
| `renderer/src/composables/useRowColorMenu.js` | Renderer | uses no module; only Snippets imports it |
| `renderer/src/composables/useSidebarTags.js` | Renderer | **check**: uses Snippets ×2, Vault ×1 |
| `renderer/src/composables/useSnippetDiffSync.js` | Renderer | **check**: uses Snippets ×2, Comparison ×1 |
| `renderer/src/composables/useSnippetDrag.js` | Renderer | uses only Snippets |
| `renderer/src/composables/useSnippetFill.js` | Renderer | **check**: uses Snippets ×3, Comparison ×1, Settings ×1 |
| `renderer/src/composables/useSnippetFilters.js` | Renderer | uses only Snippets |
| `renderer/src/composables/useSnippetNameComplete.js` | Renderer | **check**: uses Snippets ×1, Cli ×1 |
| `renderer/src/composables/useSnippetRowActions.js` | Renderer | **check**: uses Snippets ×2, Comparison ×1, Claude ×1 |
| `renderer/src/composables/useTagInput.js` | Renderer | uses only Snippets |
| `renderer/src/composables/useTagScopeSearch.js` | Renderer | uses only Snippets |
| `renderer/src/stores/snippetHistory.js` | Renderer | plan table |
| `renderer/src/stores/snippetMarks.js` | Renderer | plan table |
| `renderer/src/stores/snippetStore.js` | Renderer | plan table |
| `renderer/src/stores/snippetTags.js` | Renderer | plan table |
| `renderer/src/stores/tabSnippets.js` | Renderer | plan table |
| `renderer/src/utils/secretSnippet.js` | Domain | plan table |
| `renderer/src/utils/snippetExamples.js` | Domain | plan table |
| `renderer/src/utils/snippetFileSave.js` | Renderer | plan table |
| `renderer/src/utils/snippetHistory.js` | Domain | plan table |
| `renderer/src/utils/snippetImport.js` | Domain | plan table |
| `renderer/src/utils/snippetName.js` | Domain | plan table |
| `renderer/src/utils/snippetSource.js` | Domain | plan table |
| `renderer/src/utils/snippetState.js` | Domain | plan table |
| `renderer/src/utils/snippetTemplates.js` | Domain | plan table |
| `renderer/src/utils/tagFilter.js` | Domain | plan table |
| `renderer/src/utils/tagTree.js` | Domain | plan table |
| `renderer/src/utils/templateVars.js` | Domain | plan table |
| `shared-legacy/snippetLanguages.js` | Domain | plan table |
| `shared-legacy/tagPath.js` | Domain | plan table |

## Spreadsheet (18)

| file | layer | decided by |
| --- | --- | --- |
| `main/xlsx/errors.js` | Domain or Application | plan table |
| `main/xlsx/index.js` | Domain or Application | plan table |
| `main/xlsx/numfmt.js` | Domain or Application | plan table |
| `main/xlsx/parse.js` | Domain or Application | plan table |
| `main/xlsx/r1c1.js` | Domain or Application | plan table |
| `main/xlsx/sheet.js` | Domain or Application | plan table |
| `main/xlsx/styles.js` | Domain or Application | plan table |
| `main/xlsx/unzip.js` | Domain or Application | plan table |
| `renderer/src/adapters/csvAdapter.js` | Domain | plan table |
| `renderer/src/adapters/xlsxAdapter.js` | Domain | plan table |
| `renderer/src/components/RowMatchMenu.vue` | Renderer | **check**: uses only Spreadsheet, but imported by Comparison |
| `renderer/src/components/SpreadsheetGrid.vue` | Renderer | **check**: uses only Spreadsheet, but imported by Comparison |
| `renderer/src/utils/alignColumns.js` | Domain | plan table |
| `renderer/src/utils/alignRows.js` | Domain | plan table |
| `renderer/src/utils/csv.js` | Domain | plan table |
| `renderer/src/utils/matchRowsByKey.js` | Domain | plan table |
| `renderer/src/utils/sheetCells.js` | Domain | plan table |
| `renderer/src/utils/spreadsheetDiff.js` | Domain | plan table |

## Tabs (29)

| file | layer | decided by |
| --- | --- | --- |
| `renderer/src/components/AppUpdatedNotice.vue` | Renderer | uses only Tabs |
| `renderer/src/components/DiffTabBar.vue` | Renderer | **check**: uses Tabs ×6, Snippets ×2, Comparison ×1 |
| `renderer/src/components/StorageSettings.vue` | Renderer | **check**: uses Tabs ×2, Settings ×2, Comparison ×1 |
| `renderer/src/components/TabCloseDialog.vue` | Renderer | **check**: uses Tabs ×3, Settings ×1 |
| `renderer/src/components/TabContextMenu.vue` | Renderer | uses no module; only Tabs imports it |
| `renderer/src/components/TabEvictDialog.vue` | Renderer | **check**: uses Tabs ×2, Settings ×1 |
| `renderer/src/composables/useAppUpdated.js` | Renderer | uses only Tabs |
| `renderer/src/composables/useDataDirMove.js` | Renderer | **check**: uses Tabs ×2, Comparison ×1 |
| `renderer/src/composables/useInlineEdit.js` | Renderer | uses no module; only Tabs imports it |
| `renderer/src/composables/useSavedDiffOpen.js` | Renderer | **check**: uses Tabs ×1, Vault ×1 |
| `renderer/src/composables/useSnippetAutosave.js` | Renderer | uses no module; only Tabs imports it |
| `renderer/src/composables/useSnippetInlineEdit.js` | Renderer | **check**: uses only Tabs, but imported by Comparison |
| `renderer/src/composables/useSnippetTabs.js` | Renderer | **check**: uses Tabs ×2, Snippets ×1 |
| `renderer/src/composables/useTabContent.js` | Renderer | **check**: uses Tabs ×2, Snippets ×2 |
| `renderer/src/composables/useTabContextMenu.js` | Renderer | uses only Tabs |
| `renderer/src/composables/useTabOverflow.js` | Renderer | uses only Tabs |
| `renderer/src/composables/useTabScroll.js` | Renderer | **check**: uses only Tabs, but imported by Comparison |
| `renderer/src/stores/tabClosing.js` | Renderer | plan table |
| `renderer/src/stores/tabEviction.js` | Renderer | plan table |
| `renderer/src/stores/tabSession.js` | Renderer | plan table |
| `renderer/src/stores/tabsStore.js` | Renderer | plan table |
| `renderer/src/utils/session.js` | Renderer | uses only Tabs |
| `renderer/src/utils/tabClosePrompt.js` | Domain | plan table |
| `renderer/src/utils/tabContent.js` | Domain | plan table |
| `renderer/src/utils/tabCost.js` | Domain | plan table |
| `renderer/src/utils/tabMenu.js` | Domain | plan table |
| `renderer/src/utils/tabNotices.js` | Domain | plan table |
| `renderer/src/utils/tabStrip.js` | Domain | plan table |
| `renderer/src/utils/tabs.js` | Renderer | plan table |

## TextTools (53)

| file | layer | decided by |
| --- | --- | --- |
| `main/hashTools.js` | Infrastructure | plan table |
| `main/textCrypt.js` | Infrastructure | plan table |
| `main/textTools.js` | Infrastructure | plan table |
| `renderer/src/components/HighlightedTextarea.vue` | Renderer | uses no module; only TextTools imports it |
| `renderer/src/components/JiraRendered.vue` | Renderer | **check**: uses only TextTools, but imported by Comparison |
| `renderer/src/components/JiraTable.vue` | Renderer | uses no module; only TextTools imports it |
| `renderer/src/components/JsonTree.vue` | Renderer | uses no module; only TextTools imports it |
| `renderer/src/components/MarkdownRendered.vue` | Renderer | **check**: uses only TextTools, but imported by Comparison |
| `renderer/src/components/QuickLookConvert.vue` | Renderer | **check**: uses TextTools ×9, Settings ×2, Comparison ×1 |
| `renderer/src/components/RenderedEditor.vue` | Renderer | **check**: uses only TextTools, but imported by Comparison |
| `renderer/src/components/SnippetFormatControl.vue` | Renderer | **check**: uses only TextTools, but imported by LAN |
| `renderer/src/components/ToolBase64.vue` | Renderer | uses only TextTools |
| `renderer/src/components/ToolHash.vue` | Renderer | uses only TextTools |
| `renderer/src/components/ToolJson.vue` | Renderer | uses only TextTools |
| `renderer/src/components/ToolJwt.vue` | Renderer | uses only TextTools |
| `renderer/src/components/ToolRegex.vue` | Renderer | uses only TextTools |
| `renderer/src/components/ToolUrl.vue` | Renderer | uses only TextTools |
| `renderer/src/components/ToolUuid.vue` | Renderer | uses only TextTools |
| `renderer/src/components/ToolXml.vue` | Renderer | uses only TextTools |
| `renderer/src/components/XmlTree.vue` | Renderer | uses no module; only TextTools imports it |
| `renderer/src/composables/useContentEditable.js` | Renderer | uses only TextTools |
| `renderer/src/composables/useFormatToolbar.js` | Renderer | **check**: uses only TextTools, but imported by Comparison |
| `renderer/src/composables/usePanelScroll.js` | Renderer | uses no module; only TextTools imports it |
| `renderer/src/features/tools/components/ToolTiles.vue` | Renderer | slice tools |
| `renderer/src/features/tools/components/ToolsSection.vue` | Renderer | slice tools |
| `renderer/src/features/tools/index.js` | Renderer | slice tools |
| `renderer/src/features/tools/toolsStore.js` | Renderer | slice tools |
| `renderer/src/menuTools.js` | Renderer | plan table |
| `renderer/src/monaco-jira.js` | Renderer | plan table |
| `renderer/src/utils/base64.js` | Domain | plan table |
| `renderer/src/utils/caret.js` | Domain | uses no module; only TextTools imports it |
| `renderer/src/utils/domFormat.js` | Domain | plan table |
| `renderer/src/utils/domToBlocks.js` | Domain | plan table |
| `renderer/src/utils/epoch.js` | Domain | plan table |
| `renderer/src/utils/formatType.js` | Domain | plan table |
| `renderer/src/utils/hash.js` | Domain | plan table |
| `renderer/src/utils/jiraMarkup.js` | Domain | plan table |
| `renderer/src/utils/jiraRender.js` | Domain | plan table |
| `renderer/src/utils/jiraSerialize.js` | Domain | plan table |
| `renderer/src/utils/json.js` | Domain | plan table |
| `renderer/src/utils/jwt.js` | Domain | plan table |
| `renderer/src/utils/markdownMarkup.js` | Domain | plan table |
| `renderer/src/utils/markdownRender.js` | Domain | plan table |
| `renderer/src/utils/markdownSerialize.js` | Domain | plan table |
| `renderer/src/utils/markupEdit.js` | Domain | plan table |
| `renderer/src/utils/regex.js` | Renderer | plan table |
| `renderer/src/utils/sqlFormat.js` | Domain | plan table |
| `renderer/src/utils/textFormats.js` | Domain | plan table |
| `renderer/src/utils/toolGroups.js` | Domain | plan table |
| `renderer/src/utils/tools.js` | Domain | plan table |
| `renderer/src/utils/url.js` | Domain | plan table |
| `renderer/src/utils/uuid.js` | Domain | plan table |
| `renderer/src/utils/xml.js` | Domain | plan table |

## Vault (14)

| file | layer | decided by |
| --- | --- | --- |
| `main/appData.js` | Infrastructure | plan table |
| `main/dataFiles.js` | Domain or Application | plan table |
| `main/inboxStore.js` | Infrastructure | plan table |
| `main/kdf.js` | Infrastructure | plan table |
| `main/storeEntries.js` | Domain or Application | plan table |
| `main/vault.js` | Infrastructure | plan table |
| `main/vaultCrypt.js` | Infrastructure | plan table |
| `renderer/src/components/VaultCategoryDeleteDialog.vue` | Renderer | **check**: uses Vault ×1, Settings ×1 |
| `renderer/src/composables/useDiffRows.js` | Renderer | **check**: uses Vault ×1, Snippets ×1 |
| `renderer/src/passphrase.js` | Renderer | plan table |
| `renderer/src/stores/vaultConfirmations.js` | Renderer | plan table |
| `renderer/src/stores/vaultStore.js` | Renderer | plan table |
| `renderer/src/utils/vaultEntries.js` | Domain | plan table |
| `shared-legacy/entryAad.js` | Domain | plan table |


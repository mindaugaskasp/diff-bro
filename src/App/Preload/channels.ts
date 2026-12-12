import { backupsChannel } from '../../Modules/Backup/Contract/BackupsChannel'
import { pruneBackupsChannel } from '../../Modules/Backup/Contract/PruneBackupsChannel'
import { restoreBackupChannel } from '../../Modules/Backup/Contract/RestoreBackupChannel'
import { installShimChannel } from '../../Modules/Cli/Contract/InstallShimChannel'
import { removeShimChannel } from '../../Modules/Cli/Contract/RemoveShimChannel'
import { shimStatusChannel } from '../../Modules/Cli/Contract/ShimStatusChannel'
import { browseProgramChannel } from '../../Modules/Runner/Contract/BrowseProgramChannel'
import { chooseProgramChannel } from '../../Modules/Runner/Contract/ChooseProgramChannel'
import { disableLanguageChannel } from '../../Modules/Runner/Contract/DisableLanguageChannel'
import { enableLanguageChannel } from '../../Modules/Runner/Contract/EnableLanguageChannel'
import { findProgramsChannel } from '../../Modules/Runner/Contract/FindProgramsChannel'
import { runnerStatusChannel } from '../../Modules/Runner/Contract/RunnerStatusChannel'
import { setStopAfterChannel } from '../../Modules/Runner/Contract/SetStopAfterChannel'
import { startRunChannel } from '../../Modules/Runner/Contract/StartRunChannel'
import { stopRunChannel } from '../../Modules/Runner/Contract/StopRunChannel'
import { useProgramPathChannel } from '../../Modules/Runner/Contract/UseProgramPathChannel'
import { claudeActivityChannel } from '../../Modules/Claude/Contract/ClaudeActivityChannel'
import { claudeAppsChannel } from '../../Modules/Claude/Contract/ClaudeAppsChannel'
import { claudeConnectionChannel } from '../../Modules/Claude/Contract/ClaudeConnectionChannel'
import { clearClaudeActivityChannel } from '../../Modules/Claude/Contract/ClearClaudeActivityChannel'
import { connectClaudeAppChannel } from '../../Modules/Claude/Contract/ConnectClaudeAppChannel'
import { inboxDiscardChannel } from '../../Modules/Claude/Contract/InboxDiscardChannel'
import { inboxListChannel } from '../../Modules/Claude/Contract/InboxListChannel'
import { inboxReadChannel } from '../../Modules/Claude/Contract/InboxReadChannel'
import { setClaudeConnectionChannel } from '../../Modules/Claude/Contract/SetClaudeConnectionChannel'
import { addPeerChannel } from '../../Modules/LAN/Contract/AddPeerChannel'
import { cancelPairingChannel } from '../../Modules/LAN/Contract/CancelPairingChannel'
import { confirmPairingChannel } from '../../Modules/LAN/Contract/ConfirmPairingChannel'
import { declineOfferChannel } from '../../Modules/LAN/Contract/DeclineOfferChannel'
import { openOfferChannel } from '../../Modules/LAN/Contract/OpenOfferChannel'
import { pastePairingCodeChannel } from '../../Modules/LAN/Contract/PastePairingCodeChannel'
import { sendToPeersChannel } from '../../Modules/LAN/Contract/SendToPeersChannel'
import { sharingStateChannel } from '../../Modules/LAN/Contract/SharingStateChannel'
import { silenceSharingChannel } from '../../Modules/LAN/Contract/SilenceSharingChannel'
import { stopSharingWithChannel } from '../../Modules/LAN/Contract/StopSharingWithChannel'
import { submitPairingCodeChannel } from '../../Modules/LAN/Contract/SubmitPairingCodeChannel'
import { updateSharingChannel } from '../../Modules/LAN/Contract/UpdateSharingChannel'
import { waitingOffersChannel } from '../../Modules/LAN/Contract/WaitingOffersChannel'
import { canCopyAsFileChannel } from '../../Modules/Clipboard/Contract/CanCopyAsFileChannel'
import { copyAsFileChannel } from '../../Modules/Clipboard/Contract/CopyAsFileChannel'
import { copyTextChannel } from '../../Modules/Clipboard/Contract/CopyTextChannel'
import { readTextChannel } from '../../Modules/Clipboard/Contract/ReadTextChannel'
import { keyHandoffChannel } from '../../Modules/Mail/Contract/KeyHandoffChannel'
import { mailHandoffChannel } from '../../Modules/Mail/Contract/MailHandoffChannel'
import { decryptTextChannel } from '../../Modules/TextTools/Contract/DecryptTextChannel'
import { decryptTextRawChannel } from '../../Modules/TextTools/Contract/DecryptTextRawChannel'
import { encryptTextChannel } from '../../Modules/TextTools/Contract/EncryptTextChannel'
import { hashFileChannel } from '../../Modules/TextTools/Contract/HashFileChannel'
import { hashTextChannel } from '../../Modules/TextTools/Contract/HashTextChannel'
import { sealTextChannel } from '../../Modules/Vault/Contract/SealTextChannel'
import { openTextChannel } from '../../Modules/Vault/Contract/OpenTextChannel'
import { saveStoreChannel } from '../../Modules/Vault/Contract/SaveStoreChannel'
import { storageFolderChannel } from '../../Modules/Vault/Contract/StorageFolderChannel'
import { chooseStorageFolderChannel } from '../../Modules/Vault/Contract/ChooseStorageFolderChannel'
import { resetStorageFolderChannel } from '../../Modules/Vault/Contract/ResetStorageFolderChannel'
import { revealStorageFolderChannel } from '../../Modules/Vault/Contract/RevealStorageFolderChannel'
import { revealStoreChannel } from '../../Modules/Vault/Contract/RevealStoreChannel'
import { relaunchAppChannel } from '../../Modules/Vault/Contract/RelaunchAppChannel'
import { backupConfigChannel } from '../../Modules/Sharing/Contract/BackupConfigChannel'
import { backupConfigToChannel } from '../../Modules/Sharing/Contract/BackupConfigToChannel'
import { copyKeyChannel } from '../../Modules/Sharing/Contract/CopyKeyChannel'
import { destroyRetiredKeysChannel } from '../../Modules/Sharing/Contract/DestroyRetiredKeysChannel'
import { exportDiffChannel } from '../../Modules/Sharing/Contract/ExportDiffChannel'
import { exportKeyChannel } from '../../Modules/Sharing/Contract/ExportKeyChannel'
import { importDiffAtChannel } from '../../Modules/Sharing/Contract/ImportDiffAtChannel'
import { importDiffChannel } from '../../Modules/Sharing/Contract/ImportDiffChannel'
import { ownFingerprintChannel } from '../../Modules/Sharing/Contract/OwnFingerprintChannel'
import { ownKeyLabelChannel } from '../../Modules/Sharing/Contract/OwnKeyLabelChannel'
import { peekClipboardKeyChannel } from '../../Modules/Sharing/Contract/PeekClipboardKeyChannel'
import { pickKeyFileChannel } from '../../Modules/Sharing/Contract/PickKeyFileChannel'
import { readKeyFileChannel } from '../../Modules/Sharing/Contract/ReadKeyFileChannel'
import { removeTrustedChannel } from '../../Modules/Sharing/Contract/RemoveTrustedChannel'
import { renameTrustedChannel } from '../../Modules/Sharing/Contract/RenameTrustedChannel'
import { restoreConfigChannel } from '../../Modules/Sharing/Contract/RestoreConfigChannel'
import { retiredKeyCountChannel } from '../../Modules/Sharing/Contract/RetiredKeyCountChannel'
import { rotateKeyChannel } from '../../Modules/Sharing/Contract/RotateKeyChannel'
import { trustKeyChannel } from '../../Modules/Sharing/Contract/TrustKeyChannel'
import { trustedEmailChannel } from '../../Modules/Sharing/Contract/TrustedEmailChannel'
import { trustedKeysChannel } from '../../Modules/Sharing/Contract/TrustedKeysChannel'
import { allowDroppedPathChannel } from '../../Modules/Comparison/Contract/AllowDroppedPathChannel'
import { clipboardFilesChannel } from '../../Modules/Comparison/Contract/ClipboardFilesChannel'
import { closeStreamChannel } from '../../Modules/Comparison/Contract/CloseStreamChannel'
import { exportTextChannel } from '../../Modules/Comparison/Contract/ExportTextChannel'
import { openStreamChannel } from '../../Modules/Comparison/Contract/OpenStreamChannel'
import { pickFileChannel } from '../../Modules/Comparison/Contract/PickFileChannel'
import { readFileChannel } from '../../Modules/Comparison/Contract/ReadFileChannel'
import { streamLinesChannel } from '../../Modules/Comparison/Contract/StreamLinesChannel'
import { exportSnippetsChannel } from '../../Modules/Snippets/Contract/ExportSnippetsChannel'
import { importSnippetsChannel } from '../../Modules/Snippets/Contract/ImportSnippetsChannel'
import { cancelMergeChannel } from '../../Modules/Merge/Contract/CancelMergeChannel'
import { conflictRowsChannel } from '../../Modules/Merge/Contract/ConflictRowsChannel'
import { endMergeWalkChannel } from '../../Modules/Merge/Contract/EndMergeWalkChannel'
import { gitToolStatusChannel } from '../../Modules/Merge/Contract/GitToolStatusChannel'
import { openConflictChannel } from '../../Modules/Merge/Contract/OpenConflictChannel'
import { registerGitToolChannel } from '../../Modules/Merge/Contract/RegisterGitToolChannel'
import { saveMergeChannel } from '../../Modules/Merge/Contract/SaveMergeChannel'
import { takeConflictSideChannel } from '../../Modules/Merge/Contract/TakeConflictSideChannel'
import { unregisterGitToolChannel } from '../../Modules/Merge/Contract/UnregisterGitToolChannel'

export const CHANNELS = [
  hashTextChannel,
  hashFileChannel,
  encryptTextChannel,
  decryptTextChannel,
  decryptTextRawChannel,
  copyTextChannel,
  readTextChannel,
  copyAsFileChannel,
  canCopyAsFileChannel,
  mailHandoffChannel,
  keyHandoffChannel,
  backupsChannel,
  pruneBackupsChannel,
  restoreBackupChannel,
  shimStatusChannel,
  installShimChannel,
  removeShimChannel,
  runnerStatusChannel,
  enableLanguageChannel,
  browseProgramChannel,
  chooseProgramChannel,
  useProgramPathChannel,
  findProgramsChannel,
  disableLanguageChannel,
  setStopAfterChannel,
  startRunChannel,
  stopRunChannel,
  claudeConnectionChannel,
  setClaudeConnectionChannel,
  claudeActivityChannel,
  clearClaudeActivityChannel,
  inboxListChannel,
  inboxReadChannel,
  inboxDiscardChannel,
  claudeAppsChannel,
  connectClaudeAppChannel,
  sharingStateChannel,
  updateSharingChannel,
  silenceSharingChannel,
  addPeerChannel,
  submitPairingCodeChannel,
  cancelPairingChannel,
  confirmPairingChannel,
  pastePairingCodeChannel,
  sendToPeersChannel,
  waitingOffersChannel,
  openOfferChannel,
  declineOfferChannel,
  stopSharingWithChannel,
  sealTextChannel,
  openTextChannel,
  saveStoreChannel,
  storageFolderChannel,
  chooseStorageFolderChannel,
  resetStorageFolderChannel,
  revealStorageFolderChannel,
  revealStoreChannel,
  relaunchAppChannel,
  backupConfigChannel,
  backupConfigToChannel,
  copyKeyChannel,
  destroyRetiredKeysChannel,
  exportDiffChannel,
  exportKeyChannel,
  importDiffAtChannel,
  importDiffChannel,
  ownFingerprintChannel,
  ownKeyLabelChannel,
  peekClipboardKeyChannel,
  pickKeyFileChannel,
  readKeyFileChannel,
  removeTrustedChannel,
  renameTrustedChannel,
  restoreConfigChannel,
  retiredKeyCountChannel,
  rotateKeyChannel,
  trustKeyChannel,
  trustedEmailChannel,
  trustedKeysChannel,
  cancelMergeChannel,
  conflictRowsChannel,
  endMergeWalkChannel,
  gitToolStatusChannel,
  openConflictChannel,
  registerGitToolChannel,
  saveMergeChannel,
  takeConflictSideChannel,
  unregisterGitToolChannel,
  exportSnippetsChannel,
  importSnippetsChannel,
  allowDroppedPathChannel,
  clipboardFilesChannel,
  closeStreamChannel,
  exportTextChannel,
  openStreamChannel,
  pickFileChannel,
  readFileChannel,
  streamLinesChannel
] as const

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
  stopRunChannel
] as const

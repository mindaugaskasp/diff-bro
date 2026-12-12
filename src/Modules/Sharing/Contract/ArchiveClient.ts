import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { backupConfigChannel } from './BackupConfigChannel'
import type { backupConfigToChannel } from './BackupConfigToChannel'
import type { restoreConfigChannel } from './RestoreConfigChannel'

// The configuration archive's channels, as the Backup store's binding calls
// them: the identity and the trust store travel inside it, so they are served
// here.
export type ArchiveClient = ChannelApi<
  readonly [typeof backupConfigChannel, typeof backupConfigToChannel, typeof restoreConfigChannel]
>

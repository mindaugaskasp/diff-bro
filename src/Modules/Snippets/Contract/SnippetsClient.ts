import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { exportSnippetsChannel } from './ExportSnippetsChannel'
import type { importSnippetsChannel } from './ImportSnippetsChannel'

// The snippet file's channels as a window calls them: a bundle and a
// passphrase, never a path.
export type SnippetsClient = ChannelApi<
  readonly [typeof exportSnippetsChannel, typeof importSnippetsChannel]
>

import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { hashFileChannel } from './HashFileChannel'
import type { hashTextChannel } from './HashTextChannel'

// The module's own channels as its renderer calls them.
export type HashClient = ChannelApi<readonly [typeof hashTextChannel, typeof hashFileChannel]>

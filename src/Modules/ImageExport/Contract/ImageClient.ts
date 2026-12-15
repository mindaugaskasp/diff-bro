import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { IMAGE_CHANNELS } from './imageChannels'

// The module's own channels as its renderer calls them.
export type ImageClient = ChannelApi<typeof IMAGE_CHANNELS>

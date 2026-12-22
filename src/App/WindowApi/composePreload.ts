import { type ChannelApi, type Invoke, channelApi } from '../../Shared/Ipc/channelApi'
import { CHANNEL_NAMES } from './Channel/channelNames'
import type { CHANNELS } from './Channel/channels'

export type ModuleApi = ChannelApi<typeof CHANNELS>

// The preload's composition root: every module channel as a window.api method.
export function composePreload(invoke: Invoke): ModuleApi {
  return channelApi<typeof CHANNELS>(CHANNEL_NAMES, invoke)
}

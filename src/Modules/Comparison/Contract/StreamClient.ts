import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { closeStreamChannel } from './CloseStreamChannel'
import type { openStreamChannel } from './OpenStreamChannel'
import type { streamLinesChannel } from './StreamLinesChannel'

// The stream channels as the streamed view calls them.
export type StreamClient = ChannelApi<
  readonly [typeof openStreamChannel, typeof streamLinesChannel, typeof closeStreamChannel]
>

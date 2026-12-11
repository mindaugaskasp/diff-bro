import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { installShimChannel } from './InstallShimChannel'
import type { removeShimChannel } from './RemoveShimChannel'
import type { shimStatusChannel } from './ShimStatusChannel'

// The module's own channels as its renderer calls them.
export type ShimClient = ChannelApi<
  readonly [typeof shimStatusChannel, typeof installShimChannel, typeof removeShimChannel]
>

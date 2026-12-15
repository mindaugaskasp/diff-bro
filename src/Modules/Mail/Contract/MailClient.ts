import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { keyHandoffChannel } from './KeyHandoffChannel'
import type { mailHandoffChannel } from './MailHandoffChannel'

// The module's own channels as its renderer calls them.
export type MailClient = ChannelApi<readonly [typeof mailHandoffChannel, typeof keyHandoffChannel]>

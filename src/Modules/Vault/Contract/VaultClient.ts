import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { openTextChannel } from './OpenTextChannel'
import type { sealTextChannel } from './SealTextChannel'

// The two channels the window's store seals and opens through.
export type VaultClient = ChannelApi<readonly [typeof sealTextChannel, typeof openTextChannel]>

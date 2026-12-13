import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { gitToolStatusChannel } from './GitToolStatusChannel'
import type { registerGitToolChannel } from './RegisterGitToolChannel'
import type { unregisterGitToolChannel } from './UnregisterGitToolChannel'

// Diff Bro as git's difftool and mergetool, as the settings call it.
export type GitToolClient = ChannelApi<
  readonly [
    typeof gitToolStatusChannel,
    typeof registerGitToolChannel,
    typeof unregisterGitToolChannel
  ]
>

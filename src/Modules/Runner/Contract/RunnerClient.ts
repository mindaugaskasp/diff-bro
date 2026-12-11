import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { browseProgramChannel } from './BrowseProgramChannel'
import type { chooseProgramChannel } from './ChooseProgramChannel'
import type { disableLanguageChannel } from './DisableLanguageChannel'
import type { enableLanguageChannel } from './EnableLanguageChannel'
import type { findProgramsChannel } from './FindProgramsChannel'
import type { runnerStatusChannel } from './RunnerStatusChannel'
import type { setStopAfterChannel } from './SetStopAfterChannel'
import type { startRunChannel } from './StartRunChannel'
import type { stopRunChannel } from './StopRunChannel'
import type { useProgramPathChannel } from './UseProgramPathChannel'

// The module's own channels as its renderer calls them.
export type RunnerClient = ChannelApi<
  readonly [
    typeof runnerStatusChannel,
    typeof enableLanguageChannel,
    typeof browseProgramChannel,
    typeof chooseProgramChannel,
    typeof useProgramPathChannel,
    typeof findProgramsChannel,
    typeof disableLanguageChannel,
    typeof setStopAfterChannel,
    typeof startRunChannel,
    typeof stopRunChannel
  ]
>

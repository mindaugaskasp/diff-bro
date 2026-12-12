import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { cancelMergeChannel } from './CancelMergeChannel'
import type { conflictRowsChannel } from './ConflictRowsChannel'
import type { endMergeWalkChannel } from './EndMergeWalkChannel'
import type { openConflictChannel } from './OpenConflictChannel'
import type { saveMergeChannel } from './SaveMergeChannel'
import type { takeConflictSideChannel } from './TakeConflictSideChannel'

// A merge's channels as its window calls them: text and a row's index, never
// a path.
export type MergeClient = ChannelApi<
  readonly [
    typeof saveMergeChannel,
    typeof cancelMergeChannel,
    typeof conflictRowsChannel,
    typeof takeConflictSideChannel,
    typeof openConflictChannel,
    typeof endMergeWalkChannel
  ]
>

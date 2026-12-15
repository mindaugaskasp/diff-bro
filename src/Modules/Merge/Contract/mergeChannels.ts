import { cancelMergeChannel } from './CancelMergeChannel'
import { conflictRowsChannel } from './ConflictRowsChannel'
import { endMergeWalkChannel } from './EndMergeWalkChannel'
import { gitToolStatusChannel } from './GitToolStatusChannel'
import { openConflictChannel } from './OpenConflictChannel'
import { registerGitToolChannel } from './RegisterGitToolChannel'
import { saveMergeChannel } from './SaveMergeChannel'
import { takeConflictSideChannel } from './TakeConflictSideChannel'
import { unregisterGitToolChannel } from './UnregisterGitToolChannel'

// Every channel of the module, for the preload's list.
export const MERGE_CHANNELS = [
  cancelMergeChannel,
  conflictRowsChannel,
  endMergeWalkChannel,
  gitToolStatusChannel,
  openConflictChannel,
  registerGitToolChannel,
  saveMergeChannel,
  takeConflictSideChannel,
  unregisterGitToolChannel
] as const

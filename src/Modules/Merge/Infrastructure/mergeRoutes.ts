import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import { cancelMergeChannel } from '../Contract/CancelMergeChannel'
import { conflictRowsChannel } from '../Contract/ConflictRowsChannel'
import { endMergeWalkChannel } from '../Contract/EndMergeWalkChannel'
import { openConflictChannel } from '../Contract/OpenConflictChannel'
import { saveMergeChannel } from '../Contract/SaveMergeChannel'
import { takeConflictSideChannel } from '../Contract/TakeConflictSideChannel'
import type { MergeServices } from './MergeServices'

// What a window answers a merge through. It sends text and an index, and
// never a path.
export function mergeRoutes({ run, walk, answers }: MergeServices): Route[] {
  return [
    route(saveMergeChannel, ({ text }) => run.save(text)),
    route(cancelMergeChannel, () => run.cancel()),
    route(conflictRowsChannel, () => ok(walk.rows())),
    route(takeConflictSideChannel, ({ index, side }) => run.take(index, side)),
    route(openConflictChannel, ({ index }) => answers.openAt(index)),
    route(endMergeWalkChannel, () => {
      walk.end()
      return ok(null)
    })
  ]
}

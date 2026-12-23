import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import { allowDroppedPathChannel } from '../Contract/AllowDroppedPathChannel'
import { clipboardFilesChannel } from '../Contract/ClipboardFilesChannel'
import { exportTextChannel } from '../Contract/ExportTextChannel'
import { pickFileChannel } from '../Contract/PickFileChannel'
import { pickPairChannel } from '../Contract/PickPairChannel'
import { readFileChannel } from '../Contract/ReadFileChannel'
import type { ComparisonServices } from './ComparisonServices'

// File access lives in main alone: a window never touches the file system.
export function comparisonRoutes({ gate, reads, exports }: ComparisonServices): Route[] {
  return [
    route(pickFileChannel, ({ side }, caller) => reads.pick(side, caller)),
    route(pickPairChannel, async (_asked, caller) => ok(await reads.pickPair(caller))),
    route(readFileChannel, ({ path, isQuiet }, caller) =>
      reads.read(path, { caller, isQuiet: Boolean(isQuiet) })
    ),
    route(clipboardFilesChannel, async (_asked, caller) => ok(await reads.clipboardFiles(caller))),
    route(allowDroppedPathChannel, ({ path }) => {
      gate.allow(path)
      return ok(null)
    }),
    route(exportTextChannel, (asked, caller) => exports.exportFile(asked, caller))
  ]
}

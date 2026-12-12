import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import { closeStreamChannel } from '../Contract/CloseStreamChannel'
import { openStreamChannel } from '../Contract/OpenStreamChannel'
import { streamLinesChannel } from '../Contract/StreamLinesChannel'
import type { ComparisonServices } from './ComparisonServices'

export function streamRoutes({ streams }: ComparisonServices): Route[] {
  return [
    route(openStreamChannel, ({ leftPath, rightPath }) => streams.open(leftPath, rightPath)),
    route(streamLinesChannel, (asked) => streams.lines(asked)),
    route(closeStreamChannel, ({ token }) => {
      streams.close(token)
      return ok(null)
    })
  ]
}

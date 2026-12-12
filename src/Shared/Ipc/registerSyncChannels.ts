import { z } from '../Kernel/z'
import type { ReportFault } from './registerChannels'
import type { SyncRoute } from './syncRoute'

export interface SyncChannelHost {
  listenSync(name: string, listener: (request: unknown) => unknown): void
}

// The window is blocked until it is answered, so there always is an answer:
// null for a request the schema refuses, and for a fault, which is reported.
export function registerSyncChannels(
  host: SyncChannelHost,
  routes: readonly SyncRoute[],
  reportFault: ReportFault
): void {
  for (const entry of routes) {
    host.listenSync(entry.channel.name, (request) => {
      try {
        return entry.answer(request)
      } catch (fault) {
        if (!(fault instanceof z.ZodError)) reportFault(entry.channel.name, fault)
        return null
      }
    })
  }
}

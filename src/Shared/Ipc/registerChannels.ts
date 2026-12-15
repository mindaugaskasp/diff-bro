import { DomainError } from '../Kernel/DomainError'
import { err } from '../Kernel/err'
import { z } from '../Kernel/z'
import { BadRequestError } from './BadRequestError'
import type { Route } from './route'

export interface ChannelHost {
  listen(name: string, listener: (event: unknown, request: unknown) => Promise<unknown>): void
}

export type ReportFault = (channelName: string, fault: unknown) => void

async function answerOf(entry: Route, request: unknown, caller: unknown): Promise<unknown> {
  try {
    return await entry.answer(request, caller)
  } catch (fault) {
    if (fault instanceof DomainError) return err(fault.code)
    if (fault instanceof z.ZodError) throw new BadRequestError(entry.channel.name)
    throw fault
  }
}

// A request reaches its handler only after the channel's schema has parsed it.
// A DomainError becomes an err result; anything else is reported and crosses the
// boundary as a bare failure, never with its message.
export function registerChannels(
  host: ChannelHost,
  routes: readonly Route[],
  reportFault: ReportFault
): void {
  for (const entry of routes) {
    host.listen(entry.channel.name, async (event, request) => {
      try {
        return await answerOf(entry, request, event)
      } catch (fault) {
        if (fault instanceof BadRequestError) throw fault
        reportFault(entry.channel.name, fault)
        // Electron sends only the message across; the cause stays in this process.
        throw new Error(`internal-error: ${entry.channel.name}`, { cause: fault })
      }
    })
  }
}

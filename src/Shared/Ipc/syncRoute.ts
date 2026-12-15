import type { z } from '../Kernel/z'
import type { Channel } from './defineChannel'

export interface SyncRoute {
  readonly channel: Channel
  readonly answer: (request: unknown) => unknown
}

// A channel a window waits on. Only for what a store must read while it is
// being set up; everything else is asked and answered.
export function syncRoute<TRequest extends z.ZodType, TResponse extends z.ZodType>(
  channel: Channel<string, TRequest, TResponse>,
  answer: (request: z.output<TRequest>) => z.input<TResponse>
): SyncRoute {
  return { channel, answer: (request) => answer(channel.request.parse(request)) }
}

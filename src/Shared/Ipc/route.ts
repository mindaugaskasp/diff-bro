import type { z } from '../Kernel/z'
import type { Channel } from './defineChannel'

export interface Route {
  readonly channel: Channel
  // The caller is whatever the host says sent the request: Electron's event.
  readonly answer: (request: unknown, caller?: unknown) => Promise<unknown>
}

type Answer<TRequest extends z.ZodType, TResponse extends z.ZodType> = (
  request: z.output<TRequest>,
  caller: unknown
) => z.input<TResponse> | Promise<z.input<TResponse>>

// Pairs a channel with the function that answers it, checked against the
// channel's own schemas, then forgets the types so routes can share a list.
export function route<TRequest extends z.ZodType, TResponse extends z.ZodType>(
  channel: Channel<string, TRequest, TResponse>,
  answer: Answer<TRequest, TResponse>
): Route {
  return {
    channel,
    answer: async (request, caller) => answer(channel.request.parse(request), caller)
  }
}

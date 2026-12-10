import type { z } from '../Kernel/z'

const CHANNEL = Symbol('channel')

export interface Channel<
  TMethod extends string = string,
  TRequest extends z.ZodType = z.ZodType,
  TResponse extends z.ZodType = z.ZodType
> {
  readonly name: string
  readonly method: TMethod
  readonly request: TRequest
  readonly response: TResponse
  readonly [CHANNEL]: true
}

type ChannelDefinition<
  TMethod extends string,
  TRequest extends z.ZodType,
  TResponse extends z.ZodType
> = Omit<Channel<TMethod, TRequest, TResponse>, typeof CHANNEL>

// The symbol never leaves this file, so this is the only way to obtain a channel.
export function defineChannel<
  const TMethod extends string,
  TRequest extends z.ZodType,
  TResponse extends z.ZodType
>(
  definition: ChannelDefinition<TMethod, TRequest, TResponse>
): Channel<TMethod, TRequest, TResponse> {
  const channel: Channel<TMethod, TRequest, TResponse> = { ...definition, [CHANNEL]: true }
  return Object.freeze(channel)
}

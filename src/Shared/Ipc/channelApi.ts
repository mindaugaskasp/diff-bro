import type { z } from '../Kernel/z'
import type { Channel } from './defineChannel'

export type Invoke = (name: string, request: unknown) => Promise<unknown>

export type ChannelApi<TChannels extends readonly Channel[]> = {
  readonly [TChannel in TChannels[number] as TChannel['method']]: (
    request: z.input<TChannel['request']>
  ) => Promise<z.output<TChannel['response']>>
}

// What the preload exposes: one method per channel, each a bare invoke. Main
// validates; the preload only forwards.
export function channelApi<const TChannels extends readonly Channel[]>(
  channels: TChannels,
  invoke: Invoke
): ChannelApi<TChannels> {
  const methods = channels.map((channel) => [
    channel.method,
    async (request: unknown): Promise<unknown> => invoke(channel.name, request)
  ])
  return Object.fromEntries(methods) as ChannelApi<TChannels>
}

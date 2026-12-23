import type { z } from '../Kernel/z'
import type { Channel } from './defineChannel'
import type { ChannelName } from './ChannelName'

export type Invoke = (name: string, request: unknown) => Promise<unknown>

export type ChannelApi<TChannels extends readonly Channel[]> = {
  readonly [TChannel in TChannels[number] as TChannel['method']]: (
    request: z.input<TChannel['request']>
  ) => Promise<z.output<TChannel['response']>>
}

// What the preload exposes: one method per channel, each a bare invoke. Main
// validates; the preload only forwards, so it may hand in the channels' names
// alone and build no schema.
export function channelApi<const TChannels extends readonly Channel[]>(
  channels: TChannels | readonly ChannelName[],
  invoke: Invoke
): ChannelApi<TChannels> {
  const methods = channels.map(({ method, name }) => [
    method,
    async (request: unknown): Promise<unknown> => invoke(name, request)
  ])
  return Object.fromEntries(methods) as ChannelApi<TChannels>
}

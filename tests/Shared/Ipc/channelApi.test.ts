import { describe, expect, expectTypeOf, it } from 'vitest'
import { type ChannelApi, channelApi } from '../../../src/Shared/Ipc/channelApi'
import { defineChannel } from '../../../src/Shared/Ipc/defineChannel'
import { resultSchema } from '../../../src/Shared/Ipc/resultSchema'
import type { Result } from '../../../src/Shared/Kernel/Result'
import { z } from '../../../src/Shared/Kernel/z'

const hashTextChannel = defineChannel({
  name: 'hash:text',
  method: 'hashText',
  request: z.object({ text: z.string() }),
  response: resultSchema(z.string(), z.never())
})
const openEntryChannel = defineChannel({
  name: 'entry:open',
  method: 'openEntry',
  request: z.object({ id: z.string() }),
  response: resultSchema(z.number(), z.literal('locked'))
})
const CHANNELS = [hashTextChannel, openEntryChannel] as const

describe('channelApi', () => {
  it('exposes one method per channel, named by the channel', () => {
    const api = channelApi(CHANNELS, async () => Promise.resolve(undefined))
    expect(Object.keys(api).toSorted()).toEqual(['hashText', 'openEntry'])
  })

  it('forwards a call to its own channel with the request untouched', async () => {
    const sent: unknown[] = []
    const api = channelApi(CHANNELS, async (name, request) => {
      sent.push([name, request])
      return Promise.resolve({ ok: true, value: 3 })
    })
    await expect(api.openEntry({ id: 'e-1' })).resolves.toEqual({ ok: true, value: 3 })
    expect(sent).toEqual([['entry:open', { id: 'e-1' }]])
  })

  it('derives the client type from the channels', () => {
    type Api = ChannelApi<typeof CHANNELS>
    expectTypeOf<Api['hashText']>().parameter(0).toEqualTypeOf<{ text: string }>()
    expectTypeOf<Api['openEntry']>().returns.resolves.toExtend<Result<number, 'locked'>>()
  })
})

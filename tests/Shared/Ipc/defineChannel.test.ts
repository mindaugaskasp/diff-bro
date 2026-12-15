import { describe, expect, expectTypeOf, it } from 'vitest'
import { type Channel, defineChannel } from '../../../src/Shared/Ipc/defineChannel'
import { resultSchema } from '../../../src/Shared/Ipc/resultSchema'
import { z } from '../../../src/Shared/Kernel/z'

const hashTextChannel = defineChannel({
  name: 'hash:text',
  method: 'hashText',
  request: z.object({ text: z.string().max(16) }),
  response: resultSchema(z.string(), z.literal('too-long'))
})

describe('defineChannel', () => {
  it('keeps the wire name, the method name and both schemas', () => {
    expect(hashTextChannel.name).toBe('hash:text')
    expect(hashTextChannel.method).toBe('hashText')
    expect(hashTextChannel.request.safeParse({ text: 'abc' }).success).toBe(true)
    expect(hashTextChannel.response.safeParse({ ok: true, value: 'ff' }).success).toBe(true)
  })

  it('cannot be altered once defined', () => {
    expect(Object.isFrozen(hashTextChannel)).toBe(true)
  })

  it('keeps the method name as a literal type, for the client to key on', () => {
    expectTypeOf(hashTextChannel.method).toEqualTypeOf<'hashText'>()
  })

  it('is the only way to obtain a channel', () => {
    const lookalike = { ...hashTextChannel }
    expectTypeOf({
      name: lookalike.name,
      method: lookalike.method,
      request: lookalike.request,
      response: lookalike.response
    }).not.toExtend<Channel>()
  })
})

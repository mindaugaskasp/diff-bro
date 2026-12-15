import { describe, expect, it } from 'vitest'
import { defineChannel } from '../../../src/Shared/Ipc/defineChannel'
import { resultSchema } from '../../../src/Shared/Ipc/resultSchema'
import { syncRoute } from '../../../src/Shared/Ipc/syncRoute'
import { ok } from '../../../src/Shared/Kernel/ok'
import { z } from '../../../src/Shared/Kernel/z'

const storedChannel = defineChannel({
  name: 'store:load',
  method: 'storedText',
  request: z.object({ name: z.string() }),
  response: resultSchema(z.string(), z.never())
})

describe('syncRoute', () => {
  it('pairs a channel with a handler that answers without a promise', () => {
    const stored = syncRoute(storedChannel, ({ name }) => ok(name.toUpperCase()))
    expect(stored.channel).toBe(storedChannel)
    expect(stored.answer({ name: 'vault', extra: 1 })).toEqual({ ok: true, value: 'VAULT' })
  })

  it('never reaches the handler with a request the schema refuses', () => {
    const seen: unknown[] = []
    const stored = syncRoute(storedChannel, (request) => {
      seen.push(request)
      return ok('')
    })
    expect(() => stored.answer({ name: 7 })).toThrow(z.ZodError)
    expect(seen).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { defineChannel } from '../../../src/Shared/Ipc/defineChannel'
import { registerSyncChannels } from '../../../src/Shared/Ipc/registerSyncChannels'
import { resultSchema } from '../../../src/Shared/Ipc/resultSchema'
import { syncRoute } from '../../../src/Shared/Ipc/syncRoute'
import { ok } from '../../../src/Shared/Kernel/ok'
import { z } from '../../../src/Shared/Kernel/z'

const storedChannel = defineChannel({
  name: 'store:load',
  method: 'storedText',
  request: z.object({ name: z.string().max(8) }),
  response: resultSchema(z.string().nullable(), z.never())
})

function hostAnswering(answer: (name: string) => string | null): {
  send: (request: unknown) => unknown
  faults: unknown[][]
} {
  const listeners = new Map<string, (request: unknown) => unknown>()
  const faults: unknown[][] = []
  const host = {
    listenSync: (name: string, listener: (request: unknown) => unknown): void =>
      void listeners.set(name, listener)
  }
  const stored = syncRoute(storedChannel, ({ name }) => ok(answer(name)))
  registerSyncChannels(host, [stored], (...fault) => void faults.push(fault))
  return { send: (request) => listeners.get('store:load')?.(request), faults }
}

describe('registerSyncChannels', () => {
  it('answers at once, with what the handler said of the parsed request', () => {
    const { send, faults } = hostAnswering((name) => `text of ${name}`)
    expect(send({ name: 'vault' })).toEqual({ ok: true, value: 'text of vault' })
    expect(faults).toEqual([])
  })

  it.each([undefined, null, 'vault', {}, { name: 7 }, { name: 'far-too-long' }])(
    'answers null, without a report, for a request of %j that the schema refuses',
    (request) => {
      const seen: string[] = []
      const { send, faults } = hostAnswering((name) => {
        seen.push(name)
        return name
      })
      expect(send(request)).toBeNull()
      expect(seen).toEqual([])
      expect(faults).toEqual([])
    }
  )

  it('answers null for a handler that throws, and reports the fault by channel', () => {
    const fault = new Error('disk gone')
    const { send, faults } = hostAnswering(() => {
      throw fault
    })
    expect(send({ name: 'vault' })).toBeNull()
    expect(faults).toEqual([['store:load', fault]])
  })
})

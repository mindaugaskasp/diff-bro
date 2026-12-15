import { describe, expect, it } from 'vitest'
import { BadRequestError } from '../../../src/Shared/Ipc/BadRequestError'
import { defineChannel } from '../../../src/Shared/Ipc/defineChannel'
import { registerChannels } from '../../../src/Shared/Ipc/registerChannels'
import { resultSchema } from '../../../src/Shared/Ipc/resultSchema'
import { route } from '../../../src/Shared/Ipc/route'
import { DomainError } from '../../../src/Shared/Kernel/DomainError'
import { ok } from '../../../src/Shared/Kernel/ok'
import { z } from '../../../src/Shared/Kernel/z'
import { RecordingHost } from './RecordingHost'

class EntryLockedError extends DomainError {
  public readonly code = 'locked'
}

const openEntryChannel = defineChannel({
  name: 'entry:open',
  method: 'openEntry',
  request: z.object({ id: z.string().max(8) }),
  response: resultSchema(z.string(), z.literal('locked'))
})

function hostAnswering(answer: (id: string) => string): {
  host: RecordingHost
  faults: unknown[]
  seen: string[]
} {
  const host = new RecordingHost()
  const faults: unknown[] = []
  const seen: string[] = []
  const entryRoute = route(openEntryChannel, ({ id }) => {
    seen.push(id)
    return ok(answer(id))
  })
  registerChannels(host, [entryRoute], (_channelName, fault) => faults.push(fault))
  return { host, faults, seen }
}

describe('registerChannels', () => {
  it.each([
    ['a missing field', {}],
    ['a field of the wrong type', { id: 7 }],
    ['a field over its size cap', { id: 'far-too-long-an-id' }],
    ['no request at all', undefined],
    ['a bare string where an object is expected', 'e-1']
  ])('refuses %s before the handler runs', async (_label, request) => {
    const { host, seen, faults } = hostAnswering((id) => id)
    await expect(host.send('entry:open', request)).rejects.toBeInstanceOf(BadRequestError)
    expect(seen).toEqual([])
    expect(faults).toEqual([])
  })

  it('names the channel, and nothing of the request, in a refusal', async () => {
    const { host } = hostAnswering((id) => id)
    await expect(host.send('entry:open', { id: 7, secret: 'hunter2' })).rejects.toThrow(
      'bad-request: entry:open'
    )
  })

  it('turns a thrown DomainError into an err result carrying its code', async () => {
    const { host, faults } = hostAnswering(() => {
      throw new EntryLockedError('The entry is locked')
    })
    await expect(host.send('entry:open', { id: 'e-1' })).resolves.toEqual({
      ok: false,
      error: 'locked'
    })
    expect(faults).toEqual([])
  })

  it('reports any other fault and lets none of its message cross', async () => {
    const fault = new Error('ENOENT: /Users/someone/secret.vault')
    const { host, faults } = hostAnswering(() => {
      throw fault
    })
    await expect(host.send('entry:open', { id: 'e-1' })).rejects.toThrow(
      new Error('internal-error: entry:open')
    )
    expect(faults).toEqual([fault])
  })

  it('answers a valid request with what the handler returned', async () => {
    const { host, seen } = hostAnswering((id) => `opened ${id}`)
    await expect(host.send('entry:open', { id: 'e-1' })).resolves.toEqual({
      ok: true,
      value: 'opened e-1'
    })
    expect(seen).toEqual(['e-1'])
  })

  it('hands the handler the parsed request, without fields the schema does not name', async () => {
    const received: unknown[] = []
    const host = new RecordingHost()
    const entryRoute = route(openEntryChannel, (request) => {
      received.push(request)
      return ok('done')
    })
    registerChannels(host, [entryRoute], () => undefined)
    await host.send('entry:open', { id: 'e-1', extra: true })
    expect(received).toEqual([{ id: 'e-1' }])
  })
})

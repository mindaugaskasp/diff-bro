import { describe, expect, it } from 'vitest'
import type { Route } from '../../../../../src/Shared/Ipc/route'
import { pairingRoutes } from '../../../../../src/Modules/LAN/Infrastructure/Pairing/pairingRoutes'

function answerOf(routes: readonly Route[], name: string, request: unknown): Promise<unknown> {
  const found = routes.find((candidate) => candidate.channel.name === name)
  if (!found) throw new Error(`no route for ${name}`)
  return found.answer(request)
}

describe('pairingRoutes before sharing has started', () => {
  it.each([
    ['lan:submitCode', { id: 'request-1', code: 'ABC234' }],
    ['lan:cancel', { id: 'request-1' }],
    ['lan:confirm', { id: 'request-1', isAccepted: true }]
  ])('answers %s with no request', async (name, request) => {
    const routes = pairingRoutes(
      () => null,
      () => Promise.resolve('')
    )
    expect(await answerOf(routes, name, request)).toEqual({ ok: false, error: 'no-request' })
  })
})

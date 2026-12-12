import { describe, expect, it } from 'vitest'
import { ANA, BEN, wire } from '../fakes'
import { connectingTo, partyOf } from './pairingParty'

const reply = (
  key = `key-${ANA}`
): { header: { type: string; key: string; nonce: string }; body: null } => ({
  header: { type: 'add-reply', key, nonce: 'theirs' },
  body: null
})

async function startedAdd(): Promise<{
  party: ReturnType<typeof partyOf>
  connection: ReturnType<typeof wire>
}> {
  const connection = wire()
  const kept: Parameters<typeof connectingTo>[1] = []
  const party = partyOf(BEN, { connect: connectingTo(connection, kept) })
  await party.adder.add(ANA, 'Ana')
  party.handlers.push(...kept)
  return { party, connection }
}

describe('PairingAdderService', () => {
  it('refuses to start while it cannot connect, or while another add is going', async () => {
    const unreachable = partyOf(BEN)
    expect(await unreachable.adder.add(ANA, 'Ana')).toEqual({ ok: false, error: 'not-reachable' })
    expect(unreachable.views).toEqual([])
    const { party } = await startedAdd()
    expect(await party.adder.add(ANA, 'Ana')).toEqual({ ok: false, error: 'busy' })
  })

  it('sends its key with a commitment, and its nonce only after the reply', async () => {
    const { party, connection } = await startedAdd()
    expect(connection.sent).toEqual([
      { type: 'add-request', key: `key-${BEN}`, name: 'Me', commit: 'commit:nonce' }
    ])
    party.handlers[0]?.onFrame(reply(), connection)
    expect(connection.sent.at(-1)).toEqual({ type: 'add-reveal', nonce: 'nonce' })
    expect(party.views.map((view) => view.stage)).toEqual(['connecting', 'enter-code'])
  })

  it('ends the request when the reply carries another key', async () => {
    const { party, connection } = await startedAdd()
    party.handlers[0]?.onFrame(reply(`key-${'cc'.repeat(16)}`), connection)
    expect(party.views.at(-1)?.stage).toBe('connection-lost')
    expect(party.logLines.at(-1)).toBe(
      'add aaaaaaaa: unexpected add-reply at connecting from cccccccc'
    )
  })

  it('stores the key only once the holder accepts a matched code', async () => {
    const { party, connection } = await startedAdd()
    party.handlers[0]?.onFrame(reply(), connection)
    party.handlers[0]?.onFrame(
      { header: { type: 'add-result', result: 'accepted' }, body: null },
      connection
    )
    expect(party.stored).toEqual([])
    expect(party.views.at(-1)?.stage).toBe('cancelled')
  })

  it('tells the holder whether the code matched, and waits for it to confirm', async () => {
    const { party, connection } = await startedAdd()
    party.handlers[0]?.onFrame(reply(), connection)
    expect(party.adder.submitCode('request-1', 'aaabbb')).toEqual({
      ok: true,
      value: { isMatched: true }
    })
    expect(connection.sent.at(-1)).toEqual({ type: 'add-result', result: 'matched' })
    expect(party.views.at(-1)).toMatchObject({ stage: 'confirming', confirm: 'confirm:aaabbb' })
    party.handlers[0]?.onFrame(
      { header: { type: 'add-result', result: 'accepted' }, body: null },
      connection
    )
    await Promise.resolve()
    expect(party.stored).toEqual([`key-${ANA} as Ana (aa)`])
    expect(party.views.at(-1)?.stage).toBe('added')
  })

  it('ends the request after one wrong code', async () => {
    const { party, connection } = await startedAdd()
    party.handlers[0]?.onFrame(reply(), connection)
    expect(party.adder.submitCode('request-1', 'wrong')).toEqual({
      ok: true,
      value: { isMatched: false }
    })
    expect(connection.sent.at(-1)).toEqual({ type: 'add-result', result: 'mismatched' })
    expect(party.adder.submitCode('request-1', 'aaabbb')).toEqual({
      ok: false,
      error: 'no-request'
    })
  })
})

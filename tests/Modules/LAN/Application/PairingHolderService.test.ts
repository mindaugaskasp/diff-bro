import { describe, expect, it } from 'vitest'
import type { Frame } from '../../../../src/Modules/LAN/Application/Ports/Connection'
import { ANA, BEN, wire } from '../fakes'
import { partyOf } from './pairingParty'

const frame = (header: Frame['header']): Frame => ({ header, body: null })
const request = frame({
  type: 'add-request',
  key: `key-${BEN}`,
  name: 'Ben',
  commit: 'commit:theirs'
})
const reveal = frame({ type: 'add-reveal', nonce: 'theirs' })
const matched = frame({ type: 'add-result', result: 'matched' })

describe('PairingHolderService', () => {
  it.each([
    ['hidden', { isVisible: (): boolean => false }, 'not visible'],
    ['asked too often', { isRequestAllowed: (): boolean => false }, 'rate-limited']
  ])('drops a request while it is %s', (_name, changes, why) => {
    const party = partyOf(ANA, changes)
    const connection = wire('192.168.1.66')
    party.holder.receive(request, connection)
    expect(connection.seen.destroys).toBe(1)
    expect(party.logLines).toEqual([`request from 192.168.1.66 refused: ${why}`])
  })

  it('answers with its own key and nonce, and shows the code once the reveal keeps the commitment', () => {
    const party = partyOf(ANA)
    const connection = wire()
    party.holder.receive(request, connection)
    expect(connection.sent).toEqual([
      { type: 'add-reply', key: `key-${ANA}`, name: 'Me', nonce: 'nonce' }
    ])
    party.holder.receive(reveal, connection)
    expect(party.views.at(-1)).toMatchObject({ stage: 'show-code', code: 'aaabbb', name: 'Ben' })
  })

  it('shows no code for a reveal that breaks the commitment', () => {
    const party = partyOf(ANA)
    const connection = wire()
    party.holder.receive(request, connection)
    party.holder.receive(frame({ type: 'add-reveal', nonce: 'other' }), connection)
    expect(party.views.map((view) => view.stage)).toEqual(['connection-lost'])
  })

  it('stores the key only when the user accepts, and tells the adder either way', async () => {
    const party = partyOf(ANA)
    const connection = wire()
    for (const arrived of [request, reveal, matched]) party.holder.receive(arrived, connection)
    expect(party.stored).toEqual([])
    expect(await party.holder.confirm('request-1', true)).toEqual({ ok: true, value: null })
    expect(party.stored).toEqual([`key-${BEN} as Ben (bb)`])
    expect(connection.sent.at(-1)).toEqual({ type: 'add-result', result: 'accepted' })
    expect(await party.holder.confirm('request-1', true)).toEqual({
      ok: false,
      error: 'no-request'
    })
  })

  it('declines without storing, and ends as lost when the connection goes', async () => {
    const declining = partyOf(ANA)
    const connection = wire()
    for (const arrived of [request, reveal, matched]) declining.holder.receive(arrived, connection)
    await declining.holder.confirm('request-1', false)
    expect(declining.stored).toEqual([])
    expect(connection.sent.at(-1)).toEqual({ type: 'add-result', result: 'declined' })
    const lost = partyOf(ANA)
    const other = wire()
    lost.holder.receive(request, other)
    lost.holder.hangUp(other)
    expect(lost.views.at(-1)?.stage).toBe('connection-lost')
  })

  it('asks the allowance of a connection whose address is gone under one shared name', () => {
    const asked: string[] = []
    const party = partyOf(ANA, {
      isRequestAllowed: (remote): boolean => {
        asked.push(remote)
        return false
      }
    })
    const connection = { ...wire(), remote: undefined }
    party.holder.receive(request, connection)
    expect(asked).toEqual([''])
    expect(party.logLines).toEqual(['request from undefined refused: rate-limited'])
  })
})

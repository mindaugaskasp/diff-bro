import { describe, expect, it } from 'vitest'
import { PeerTable } from '../../../../../src/Modules/LAN/Domain/Peer/PeerTable'
import type { Sighting } from '../../../../../src/Modules/LAN/Domain/Peer/Sighting'

const SELF = 'ff'.repeat(16)
const ANA = 'ab'.repeat(16)
const seen = (changes: Partial<Sighting> = {}): Sighting => ({
  fp: ANA,
  name: 'Ana',
  port: 4000,
  address: '192.168.1.5',
  ttl: 120,
  version: 2,
  ...changes
})

describe('PeerTable', () => {
  it('says whether a sighting changed what is listed', () => {
    const table = new PeerTable(SELF)
    expect(table.noteSighting(seen(), 0)).toBe('changed')
    expect(table.noteSighting(seen(), 1)).toBe('unchanged')
    expect(table.noteSighting(seen({ name: 'Ana M' }), 2)).toBe('changed')
    expect(table.noteSighting(seen({ fp: SELF }), 3)).toBe('unchanged')
    expect(table.rows()).toEqual([{ fp: ANA, name: 'Ana M', version: 2 }])
  })

  // Anyone can announce someone else's fingerprint.
  it('keeps a live peer where it was first seen, goodbye included', () => {
    const table = new PeerTable()
    table.noteSighting(seen(), 0)
    expect(table.noteSighting(seen({ address: '192.168.1.66' }), 1)).toBe('unchanged')
    expect(table.noteSighting(seen({ address: '192.168.1.66', ttl: 0 }), 1)).toBe('unchanged')
    expect(table.endpointOf(ANA)).toEqual({ address: '192.168.1.5', port: 4000 })
    expect(table.noteSighting(seen({ ttl: 0 }), 2)).toBe('changed')
    expect(table.endpointOf(ANA)).toBeNull()
  })

  it('counts the peers it forgot, capping how long any is kept', () => {
    const table = new PeerTable()
    table.noteSighting(seen({ ttl: 86_400 }), 0)
    table.noteSighting(seen({ fp: 'cd'.repeat(16), ttl: 5 }), 0)
    expect(table.forgetExpired(4999)).toBe(0)
    expect(table.forgetExpired(5000)).toBe(1)
    expect(table.forgetExpired(120_000)).toBe(1)
    expect(table.rows()).toEqual([])
  })

  it('is emptied in one go', () => {
    const table = new PeerTable()
    table.noteSighting(seen(), 0)
    table.clear()
    expect(table.rows()).toEqual([])
  })
})

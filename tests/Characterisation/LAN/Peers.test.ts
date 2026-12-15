import { describe, expect, it } from 'vitest'
import { MAX_PEERS, MAX_PER_ADDRESS, type Seen, peerTable, shownPeers } from './subject'

const SELF = 'ff'.repeat(16)
const fpOf = (index: number): string => index.toString(16).padStart(32, '0')
const seen = (changes: Partial<Seen> = {}): Seen => ({
  fp: fpOf(1),
  name: 'Ana',
  port: 4000,
  address: '192.168.1.5',
  ttl: 120,
  version: 2,
  ...changes
})

describe('the peers seen on the network', () => {
  it('never include this computer', () => {
    const table = peerTable(SELF)
    expect(table.isChangeSeen(seen({ fp: SELF }), 0)).toBe(false)
    expect(table.rows()).toEqual([])
  })

  // Anyone can announce someone else's fingerprint.
  it('keep a live peer at the address it was first seen at', () => {
    const table = peerTable(SELF)
    table.isChangeSeen(seen(), 0)
    expect(table.isChangeSeen(seen({ address: '192.168.1.66', name: 'Eve' }), 1000)).toBe(false)
    expect(table.isChangeSeen(seen({ address: '192.168.1.66', ttl: 0 }), 1000)).toBe(false)
    expect(table.endpointOf(fpOf(1))).toEqual({ address: '192.168.1.5', port: 4000 })
    expect(table.rows()).toEqual([{ fp: fpOf(1), name: 'Ana', version: 2 }])
  })

  it('let a peer move once its last announcement has run out', () => {
    const table = peerTable(SELF)
    table.isChangeSeen(seen(), 0)
    expect(table.isChangeSeen(seen({ address: '192.168.1.66' }), 119_999)).toBe(false)
    expect(table.isChangeSeen(seen({ address: '192.168.1.66' }), 120_000)).toBe(true)
    expect(table.endpointOf(fpOf(1))).toEqual({ address: '192.168.1.66', port: 4000 })
  })

  it('say whether what is shown changed', () => {
    const table = peerTable(SELF)
    expect(table.isChangeSeen(seen(), 0)).toBe(true)
    expect(table.isChangeSeen(seen(), 10)).toBe(false)
    expect(table.isChangeSeen(seen({ name: 'Ana M' }), 20)).toBe(true)
    expect(table.isChangeSeen(seen({ name: 'Ana M', port: 4001 }), 30)).toBe(true)
    expect(table.isChangeSeen(seen({ name: 'Ana M', port: 4001, version: 1 }), 40)).toBe(true)
    expect(table.isChangeSeen(seen({ name: 'Ana M', port: 4001, version: 1, ttl: 5 }), 50)).toBe(
      false
    )
  })

  it('drop a peer that says goodbye, and one never seen says nothing', () => {
    const table = peerTable(SELF)
    expect(table.isChangeSeen(seen({ ttl: 0 }), 0)).toBe(false)
    table.isChangeSeen(seen(), 0)
    expect(table.isChangeSeen(seen({ ttl: 0 }), 10)).toBe(true)
    expect(table.rows()).toEqual([])
    expect(table.endpointOf(fpOf(1))).toBeNull()
  })

  it('forget a peer when its announcement runs out, however long it asked for', () => {
    const table = peerTable(SELF)
    table.isChangeSeen(seen({ ttl: 86_400 }), 0)
    table.isChangeSeen(seen({ fp: fpOf(2), name: 'Ben', ttl: 5 }), 0)
    expect(table.isAnyExpired(4999)).toBe(false)
    expect(table.isAnyExpired(5000)).toBe(true)
    expect(table.rows().map((row) => row.name)).toEqual(['Ana'])
    expect(table.isAnyExpired(119_999)).toBe(false)
    expect(table.isAnyExpired(120_000)).toBe(true)
    expect(table.rows()).toEqual([])
  })

  it('hold no more than sixteen from one address', () => {
    const table = peerTable(SELF)
    for (let index = 0; index < MAX_PER_ADDRESS; index += 1) {
      expect(table.isChangeSeen(seen({ fp: fpOf(index) }), 0)).toBe(true)
    }
    expect(table.isChangeSeen(seen({ fp: fpOf(99) }), 0)).toBe(false)
    expect(table.isChangeSeen(seen({ fp: fpOf(99), address: '192.168.1.6' }), 0)).toBe(true)
    expect(table.isChangeSeen(seen({ fp: fpOf(3), name: 'Renamed' }), 0)).toBe(true)
    expect(table.rows()).toHaveLength(MAX_PER_ADDRESS + 1)
    expect(MAX_PER_ADDRESS).toBe(16)
  })

  it('hold no more than 256 in all', () => {
    const table = peerTable(SELF)
    for (let index = 0; index < MAX_PEERS; index += 1) {
      table.isChangeSeen(seen({ fp: fpOf(index), address: `10.0.${String(index)}.1` }), 0)
    }
    expect(table.rows()).toHaveLength(256)
    expect(table.isChangeSeen(seen({ fp: fpOf(999), address: '10.9.9.9' }), 0)).toBe(false)
    expect(
      table.isChangeSeen(seen({ fp: fpOf(5), address: '10.0.5.1', name: 'Still here' }), 0)
    ).toBe(true)
  })

  it('are shown by name, without where they are', () => {
    const table = peerTable()
    table.isChangeSeen(seen({ fp: fpOf(1), name: 'Zoe' }), 0)
    table.isChangeSeen(seen({ fp: fpOf(2), name: 'ana', version: 1 }), 0)
    table.isChangeSeen(seen({ fp: fpOf(3), name: 'Ben' }), 0)
    expect(table.rows()).toEqual([
      { fp: fpOf(2), name: 'ana', version: 1 },
      { fp: fpOf(3), name: 'Ben', version: 2 },
      { fp: fpOf(1), name: 'Zoe', version: 2 }
    ])
    table.clear()
    expect(table.rows()).toEqual([])
    expect(table.endpointOf(fpOf(1))).toBeNull()
  })

  it('go by the name the user gave, once trusted', () => {
    const rows = [
      { fp: fpOf(1), name: 'Announced', version: 2 },
      { fp: fpOf(2), name: 'Stranger', version: 1 }
    ]
    expect(shownPeers(rows, [{ fingerprint: fpOf(1), label: 'Ana (work)' }])).toEqual([
      { fp: fpOf(1), name: 'Ana (work)', version: 2, isTrusted: true },
      { fp: fpOf(2), name: 'Stranger', version: 1, isTrusted: false }
    ])
    expect(shownPeers([], [])).toEqual([])
  })
})

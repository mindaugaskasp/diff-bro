import { describe, expect, it } from 'vitest'
import { FrameRouterService } from '../../../../src/Modules/LAN/Application/FrameRouterService'
import type { Connection } from '../../../../src/Modules/LAN/Application/Ports/Connection'
import type { Frame } from '../../../../src/Modules/LAN/Application/Ports/Frame'

function connection(): Connection & { readonly seen: { destroys: number } } {
  const seen = { destroys: 0 }
  return {
    seen,
    remote: '192.168.1.9',
    send: (): void => undefined,
    close: (): void => undefined,
    destroy: (): void => {
      seen.destroys += 1
    }
  }
}

const frame = (type: string): Frame => ({ header: { type }, body: null })

describe('FrameRouterService', () => {
  it('hands a frame to what answers its type, and drops a sender nobody answers', () => {
    const frames = new FrameRouterService()
    const got: Frame[] = []
    frames.on('item', (arrived) => got.push(arrived))
    const sender = connection()
    frames.route(frame('item'), sender)
    frames.route(frame('revoke'), sender)
    frames.route(frame('constructor'), sender)
    expect(got).toEqual([frame('item')])
    expect(sender.seen.destroys).toBe(2)
  })

  it('accepts a frame unless what checks its type says no', () => {
    const frames = new FrameRouterService()
    expect(frames.isAccepted({ type: 'item' })).toBe(true)
    frames.accept('item', (header) => header['fp'] === 'known')
    expect(frames.isAccepted({ type: 'item', fp: 'known' })).toBe(true)
    expect(frames.isAccepted({ type: 'item', fp: 'other' })).toBe(false)
    expect(frames.isAccepted({ type: 'toString' })).toBe(true)
  })

  it('tells everyone who asked when a connection closes', () => {
    const frames = new FrameRouterService()
    const told: string[] = []
    frames.onClosed(() => told.push('first'))
    frames.onClosed(() => told.push('second'))
    frames.announceClosed(connection())
    expect(told).toEqual(['first', 'second'])
  })
})

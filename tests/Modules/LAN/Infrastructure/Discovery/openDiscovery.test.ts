import { describe, expect, it, vi } from 'vitest'
import { openDiscovery } from '../../../../../src/Modules/LAN/Infrastructure/Discovery/openDiscovery'

const { joined, BROKEN } = vi.hoisted(() => ({
  joined: new Array<[string, string]>(),
  BROKEN: '10.0.0.7'
}))

// No packet leaves this machine: the multicast socket is a recording stand-in.
vi.mock('node:dgram', async () => {
  const events = await import('node:events')
  const createSocket = (): object => {
    const emitter = new events.EventEmitter()
    return {
      on: (event: string, listener: () => void): unknown => emitter.on(event, listener),
      once: (event: string, listener: () => void): unknown => emitter.once(event, listener),
      bind: (_port: number, onBound: () => void): void => {
        queueMicrotask(onBound)
      },
      ['setMulticastTTL']: (): void => undefined,
      ['setMulticastLoopback']: (): void => undefined,
      addMembership: (group: string, address: string): void => {
        if (address === BROKEN) throw new Error('EADDRNOTAVAIL')
        joined.push([group, address])
      },
      close: (onClosed: () => void): void => {
        onClosed()
      }
    }
  }
  return { createSocket, default: { createSocket } }
})

describe('openDiscovery', () => {
  it('joins the group on every interface that lets it, and passes over one that does not', async () => {
    const discovery = await openDiscovery({
      addresses: [BROKEN, '192.168.1.5'],
      announcement: () => null,
      onPeer: (): void => undefined
    })
    expect(joined).toEqual([['224.0.0.251', '192.168.1.5']])
    await discovery.close()
  })
})

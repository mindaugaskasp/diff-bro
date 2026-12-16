import { describe, expect, it } from 'vitest'
import { admitPrivate } from '../../../../../src/Modules/LAN/Infrastructure/Connection/admitPrivate'

interface StandIn {
  readonly remoteAddress?: string | undefined
  readonly localAddress?: string | undefined
  readonly steps: string[]
  readonly destroy: () => void
  readonly resume: () => void
}

const LINKS = {
  en0: [{ address: '192.168.1.5', netmask: '255.255.255.0', family: 'IPv4', internal: false }]
}

const socketFrom = (remoteAddress: string | undefined, localAddress = '192.168.1.5'): StandIn => {
  const steps: string[] = []
  return {
    remoteAddress,
    localAddress,
    steps,
    destroy: (): void => {
      steps.push('destroyed')
    },
    resume: (): void => {
      steps.push('resumed')
    }
  }
}

const admittedFrom = (remoteAddress: string | undefined, localAddress?: string): string[] => {
  const socket = socketFrom(remoteAddress, localAddress)
  admitPrivate(
    socket,
    (held, remote) => {
      held.steps.push(`handed ${remote}`)
    },
    () => LINKS
  )
  return socket.steps
}

describe('a connection reaching the listener', () => {
  it('from a private address is handed on, then read', () => {
    expect(admittedFrom('192.168.1.20')).toEqual(['handed 192.168.1.20', 'resumed'])
  })

  it('from a public address is dropped before a byte is read', () => {
    expect(admittedFrom('8.8.8.8')).toEqual(['destroyed'])
  })

  it('with no address at all is dropped too', () => {
    expect(admittedFrom(undefined)).toEqual(['destroyed'])
  })

  it('from a private address off the bound interface’s own subnet is dropped unread', () => {
    expect(admittedFrom('10.0.0.9')).toEqual(['destroyed'])
    expect(admittedFrom('192.168.2.20')).toEqual(['destroyed'])
  })

  it('to an address no interface holds is dropped too', () => {
    expect(admittedFrom('192.168.1.20', '192.168.9.9')).toEqual(['destroyed'])
  })
})

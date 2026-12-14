import { describe, expect, it } from 'vitest'
import { admitPrivate } from '../../../../../src/Modules/LAN/Infrastructure/Connection/admitPrivate'

interface StandIn {
  readonly remoteAddress?: string | undefined
  readonly steps: string[]
  readonly destroy: () => void
  readonly resume: () => void
}

const socketFrom = (remoteAddress: string | undefined): StandIn => {
  const steps: string[] = []
  return {
    remoteAddress,
    steps,
    destroy: (): void => {
      steps.push('destroyed')
    },
    resume: (): void => {
      steps.push('resumed')
    }
  }
}

const admittedFrom = (remoteAddress: string | undefined): string[] => {
  const socket = socketFrom(remoteAddress)
  admitPrivate(socket, (held, remote) => {
    held.steps.push(`handed ${remote}`)
  })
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
})

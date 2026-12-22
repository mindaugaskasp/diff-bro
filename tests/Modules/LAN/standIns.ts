import { join } from 'node:path'
import type { DiscoveryOpening, Sockets } from '../../../src/Modules/LAN/Application/Ports/Sockets'
import type { LanPorts } from '../../../src/Modules/LAN/Infrastructure/Runtime/LanPorts'
import { type Keys, type World, sharingOver } from './fakes'
import type { ConnectionHandlers } from '../../../src/Modules/LAN/Application/Ports/ConnectionHandlers'

export interface SocketsSeen {
  listens: number
  closes: number
  handlers: ConnectionHandlers | null
  opening: DiscoveryOpening | null
}

const done = (): Promise<void> => Promise.resolve()

// The session's two sockets, as stand-ins that record what was asked of them.
export function standInSockets(seen: SocketsSeen): Sockets {
  return {
    interfaceAddresses: () => ['192.168.1.5'],
    listen: (_addresses, handlers): ReturnType<Sockets['listen']> => {
      Object.assign(seen, { listens: seen.listens + 1, handlers })
      return Promise.resolve({
        port: 4000,
        close: (): Promise<void> => {
          Object.assign(seen, { closes: seen.closes + 1 })
          return done()
        }
      })
    },
    discover: (opening): ReturnType<Sockets['discover']> => {
      Object.assign(seen, { opening })
      return Promise.resolve({ announce: done, query: done, sayGoodbye: done, close: done })
    }
  }
}

export const newSocketsSeen = (): SocketsSeen => ({
  listens: 0,
  closes: 0,
  handlers: null,
  opening: null
})

export interface PortsSeen {
  readonly told: [string, unknown][]
  readonly faults: string[]
  identityChanged: () => void
}

export const newPortsSeen = (): PortsSeen => ({
  told: [],
  faults: [],
  identityChanged: (): void => undefined
})

// The module's ports over a profile folder, stand-in sockets and Sharing as the fakes keep it.
export function lanPortsOver(
  folder: string,
  sharing: { world: World; own: Keys },
  seen: { ports: PortsSeen; sockets: SocketsSeen }
): LanPorts {
  return {
    sharing: sharingOver(sharing.world, sharing.own),
    profileFile: (name) => join(folder, name),
    computer: {
      platform: 'linux',
      env: {},
      hostname: () => 'Test Box',
      run: () => Promise.reject(new Error('no program runs here'))
    },
    clipboardText: () => Promise.resolve(''),
    tellWindows: (channel, told): void => void seen.ports.told.push([channel, told]),
    log: (): void => undefined,
    reportFault: (message): void => void seen.ports.faults.push(message),
    onIdentityChanged: (listener): void => {
      Object.assign(seen.ports, { identityChanged: listener })
    },
    sockets: standInSockets(seen.sockets),
    connect: () => Promise.reject(new Error('ECONNREFUSED'))
  }
}

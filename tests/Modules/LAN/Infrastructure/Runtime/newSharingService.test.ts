import { type Server, type Socket, createServer } from 'node:net'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrustedSendersService } from '../../../../../src/Modules/LAN/Application/TrustedSendersService'
import { boundPort } from '../../../../../src/Modules/LAN/Infrastructure/Connection/boundPort'
import { newSharingService } from '../../../../../src/Modules/LAN/Infrastructure/Runtime/newSharingService'
import { removeFolder, temporaryFolder } from '../../../Sharing/Infrastructure/temporaryFolder'
import { ANA, comparison, newKeys, newWorld } from '../../fakes'
import { lanPortsOver, newPortsSeen, newSocketsSeen } from '../../standIns'

const LOOPBACK = '127.0.0.1'

let folder = ''
const dialledIn: Socket[] = []
let server: Server | null = null

beforeEach(() => {
  folder = temporaryFolder()
})

afterEach(async () => {
  for (const socket of dialledIn.splice(0)) socket.destroy()
  const closing = server
  if (closing) {
    await new Promise<void>((done) => {
      closing.close(() => {
        done()
      })
    })
  }
  removeFolder(folder)
})

function loopbackServer(): Promise<number> {
  return new Promise((resolve) => {
    server = createServer((socket) => {
      dialledIn.push(socket)
      socket.once('data', () => socket.destroy())
    })
    server.listen({ host: LOOPBACK, port: 0 }, () => {
      resolve(boundPort(server?.address() ?? null))
    })
  })
}

describe('newSharingService', () => {
  it("dials through the platform's own connector when none is given", async () => {
    const port = await loopbackServer()
    const seen = { ports: newPortsSeen(), sockets: newSocketsSeen() }
    const world = newWorld([{ fingerprint: ANA, label: 'Ana' }])
    const ports = lanPortsOver(folder, { world, own: newKeys() }, seen)
    const service = newSharingService({
      ports: { ...ports, connect: undefined },
      senders: new TrustedSendersService(ports.sharing),
      onChange: (): void => undefined,
      onTrustChanged: (): void => undefined
    })
    await service.start()
    const heard = { fp: ANA, name: 'Ana', version: 2, port, ttl: 120 }
    seen.sockets.opening?.onPeer({ ...heard, address: LOOPBACK, source: LOOPBACK })
    const sent = await service.current()?.offers.send({ fps: [ANA], diff: comparison() })
    expect(sent).toEqual({
      ok: true,
      value: { sent: [], failed: [{ name: 'Ana', reason: 'closed' }] }
    })
    expect(dialledIn).toHaveLength(1)
    await service.current()?.session.stop()
  })
})

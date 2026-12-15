import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrustedSendersService } from '../../../../../src/Modules/LAN/Application/TrustedSendersService'
import { lanRoutes } from '../../../../../src/Modules/LAN/Infrastructure/Runtime/lanRoutes'
import { newSharingService } from '../../../../../src/Modules/LAN/Infrastructure/Runtime/newSharingService'
import type { Route } from '../../../../../src/Shared/Ipc/route'
import { removeFolder, temporaryFolder } from '../../../Sharing/Infrastructure/temporaryFolder'
import { ANA, comparison, newKeys, newWorld } from '../../fakes'
import { lanPortsOver, newPortsSeen, newSocketsSeen } from '../../standIns'

let folder = ''

beforeEach(() => {
  folder = temporaryFolder()
})

afterEach(() => {
  removeFolder(folder)
})

function routesBeforeStart(): Route[] {
  const seen = { ports: newPortsSeen(), sockets: newSocketsSeen() }
  const ports = lanPortsOver(folder, { world: newWorld(), own: newKeys() }, seen)
  const sharing = newSharingService({
    ports,
    senders: new TrustedSendersService(ports.sharing),
    onChange: (): void => undefined,
    onTrustChanged: (): void => undefined
  })
  return lanRoutes({ sharing, clipboardText: ports.clipboardText, tellWindows: ports.tellWindows })
}

function answerOf(routes: readonly Route[], name: string, request: unknown): Promise<unknown> {
  const found = routes.find((candidate) => candidate.channel.name === name)
  if (!found) throw new Error(`no route for ${name}`)
  return found.answer(request)
}

describe('lanRoutes before sharing has started', () => {
  it('sends nothing, and has nothing waiting', async () => {
    const routes = routesBeforeStart()
    expect(await answerOf(routes, 'lan:send', { fps: [ANA], diff: comparison() })).toEqual({
      ok: false,
      error: 'bad-request'
    })
    expect(await answerOf(routes, 'lan:items', {})).toEqual({ ok: true, value: [] })
  })
})

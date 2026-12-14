import { describe, expect, it } from 'vitest'
import type { PendingNotices } from '../../../../../src/Modules/LAN/Application/Ports/PendingNotices'
import type { Runtime } from '../../../../../src/Modules/LAN/Application/Runtime'
import { TrustedSendersService } from '../../../../../src/Modules/LAN/Application/TrustedSendersService'
import type { Header } from '../../../../../src/Modules/LAN/Domain/Frame/Header'
import { defaultSettings } from '../../../../../src/Modules/LAN/Domain/Setting/defaultSettings'
import { frameCrypto } from '../../../../../src/Modules/LAN/Infrastructure/FrameCrypto/frameCrypto'
import { pairingCodes } from '../../../../../src/Modules/LAN/Infrastructure/Pairing/pairingCodes'
import { runtimeOpener } from '../../../../../src/Modules/LAN/Infrastructure/Runtime/runtimeOpener'
import {
  ANA,
  BEN,
  NOW,
  SELF,
  type World,
  inboxOf,
  newKeys,
  newWorld,
  sharingOver,
  wire
} from '../../fakes'
import { type SocketsSeen, newSocketsSeen, standInSockets } from '../../standIns'

const own = newKeys()
const idle = (): void => undefined
const keepNothing: PendingNotices = { keep: idle, take: () => null }

interface Opened {
  readonly runtime: Runtime
  readonly seen: SocketsSeen
  readonly told: [string, unknown][]
}

async function openedOver(world: World, pending = keepNothing): Promise<Opened> {
  const seen = newSocketsSeen()
  const told: [string, unknown][] = []
  const sharing = sharingOver(world, own)
  const open = runtimeOpener({
    sharing,
    senders: new TrustedSendersService(sharing),
    inbox: inboxOf(),
    pending,
    crypto: frameCrypto,
    connect: () => Promise.reject(new Error('ECONNREFUSED')),
    sockets: standInSockets(seen),
    tellWindows: (channel, view): void => void told.push([channel, view]),
    onChange: idle,
    onTrustChanged: idle,
    log: idle,
    now: () => NOW
  })
  const runtime = open(defaultSettings('Me'), { priv: own.priv, pub: { fingerprint: SELF } })
  await runtime.session.start()
  return { runtime, seen, told }
}

const fieldOf = (shown: unknown, name: string): unknown =>
  typeof shown === 'object' && shown !== null ? Reflect.get(shown, name) : undefined

function idOfShownCode(told: readonly [string, unknown][]): string {
  const view = told.find(([, shown]) => fieldOf(shown, 'stage') === 'show-code')
  const id = fieldOf(view?.[1], 'id')
  if (typeof id !== 'string') throw new Error('no code was shown')
  return id
}

// Ben asks to be added, keeps his commitment, and types the code he was shown.
function benAsks({ seen }: Opened): void {
  const connection = wire()
  const nonce = pairingCodes.newNonce()
  const frames: Header[] = [
    {
      type: 'add-request',
      key: `key-${BEN}`,
      name: 'Ben',
      commit: pairingCodes.commitmentOf(nonce)
    },
    { type: 'add-reveal', nonce },
    { type: 'add-result', result: 'matched' }
  ]
  for (const header of frames) seen.handlers?.onFrame({ header, body: null }, connection)
}

describe('runtimeOpener', () => {
  it('keeps a key under its fingerprint when its name and the marked name are both taken', async () => {
    const world = newWorld()
    world.takenNames.push('Ben', `Ben (${BEN.slice(0, 4)})`)
    const opened = await openedOver(world)
    benAsks(opened)
    await opened.runtime.pairing.confirm(idOfShownCode(opened.told), true)
    expect(world.stored.map((kept) => kept.label)).toEqual([BEN])
  })

  it('asks for a notice owed to someone seen again, and goes on when none can be read', async () => {
    const asked: string[] = []
    const unreadable: PendingNotices = {
      keep: idle,
      take: (recipient): never => {
        asked.push(recipient)
        throw new Error('unreadable')
      }
    }
    const { seen } = await openedOver(newWorld(), unreadable)
    const heard = { fp: ANA, name: 'Ana', version: 2, port: 5000, ttl: 120 }
    seen.opening?.onPeer({ ...heard, address: '192.168.1.9', source: '192.168.1.9' })
    await Promise.resolve()
    expect(asked).toEqual([ANA])
  })
})

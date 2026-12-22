import { describe, expect, it } from 'vitest'
import type { LanState } from '../../../../src/Modules/LAN/Application/LanState'
import { SharingService } from '../../../../src/Modules/LAN/Application/SharingService'
import { defaultSettings } from '../../../../src/Modules/LAN/Domain/Setting/defaultSettings'
import type { LanSettings } from '../../../../src/Modules/LAN/Domain/Setting/LanSettings'
import { ANA, NOW, newKeys, newWorld, sharingOver } from '../fakes'
import type { Started } from '../../../../src/Modules/LAN/Application/Started'

interface Seen {
  readonly events: string[]
  readonly kept: LanSettings[]
  readonly told: LanState[]
  ownFp: string
}

function serviceWith(): { service: SharingService<Started>; seen: Seen } {
  const seen: Seen = { events: [], kept: [], told: [], ownFp: 'own-1' }
  const sharing = sharingOver(newWorld([{ fingerprint: ANA, label: 'Ana (work)' }]), newKeys())
  const runtimeOver = (settings: LanSettings): Started => {
    const held = { settings }
    const session = {
      start: (): Promise<void> => Promise.resolve(void seen.events.push('start')),
      stop: (): Promise<void> => Promise.resolve(void seen.events.push('stop')),
      apply: (next: LanSettings): Promise<void> => {
        held.settings = next
        return Promise.resolve(void seen.events.push('apply'))
      },
      endpointOf: (): null => null,
      peers: (): { fp: string; name: string; version: number }[] => [
        { fp: ANA, name: 'Announced', version: 2 }
      ],
      isOnline: (): boolean => held.settings.isEnabled,
      settings: (): LanSettings => held.settings
    }
    const pairing = { cancelAll: (): void => void seen.events.push('cancel pairing') }
    return { session, pairing }
  }
  const service = new SharingService({
    files: {
      settings: (computerName): LanSettings => seen.kept.at(-1) ?? defaultSettings(computerName),
      keep: (settings): void => {
        seen.kept.push(settings)
      }
    },
    sharing: {
      ...sharing,
      identity: (): ReturnType<typeof sharing.identity> =>
        Promise.resolve({ priv: { sign: '' }, pub: { fingerprint: seen.ownFp } })
    },
    computerName: (): Promise<string> => Promise.resolve('Mac.local'),
    openRuntime: (settings): Started => {
      seen.events.push('open')
      return runtimeOver(settings)
    },
    refreshSenders: (): Promise<void> => Promise.resolve(void seen.events.push('refresh')),
    tellWindows: (_channel, state): void => {
      seen.told.push(state)
    },
    now: (): number => NOW
  })
  return { service, seen }
}

describe('SharingService', () => {
  it('is off, with no one seen, before it has started', async () => {
    const { service } = serviceWith()
    expect(await service.state()).toEqual({
      isEnabled: false,
      isVisible: false,
      hasPopups: true,
      silencedUntil: 0,
      name: '',
      isOnline: false,
      peers: []
    })
    expect(service.current()).toBeNull()
  })

  it('starts under this computer’s name, and lists a trusted peer by the name the user gave', async () => {
    const { service, seen } = serviceWith()
    await service.start()
    expect(seen.events).toEqual(['open', 'refresh', 'start'])
    expect(await service.state()).toMatchObject({
      isEnabled: true,
      name: 'Mac',
      isOnline: true,
      peers: [{ fp: ANA, name: 'Ana (work)', version: 2, isTrusted: true }]
    })
  })

  it('keeps a change on disk and applies it; turning sharing off ends every request first', async () => {
    const { service, seen } = serviceWith()
    await service.start()
    seen.events.length = 0
    expect(await service.update({ name: '  Renamed  ' })).toMatchObject({ name: 'Renamed' })
    expect(seen.events).toEqual(['apply'])
    await service.update({ isEnabled: false })
    expect(seen.events).toEqual(['apply', 'cancel pairing', 'apply'])
    expect(seen.kept.at(-1)).toMatchObject({ isEnabled: false, name: 'Renamed' })
  })

  it('silences for a length that is one of the choices, and ends a silence when turned back on', async () => {
    const { service } = serviceWith()
    await service.start()
    expect(await service.silence(5)).toMatchObject({
      silencedUntil: NOW + 300_000,
      hasPopups: true
    })
    expect(await service.silence(7)).toMatchObject({ silencedUntil: NOW + 300_000 })
    expect(await service.update({ hasPopups: true })).toMatchObject({ silencedUntil: 0 })
    expect(await service.silence('forever')).toMatchObject({ hasPopups: false, silencedUntil: 0 })
  })

  it('restarts under a new identity key, and not under the one it started with', async () => {
    const { service, seen } = serviceWith()
    await service.start()
    seen.events.length = 0
    await service.restartOnNewKey()
    expect(seen.events).toEqual([])
    seen.ownFp = 'own-2'
    await service.restartOnNewKey()
    expect(seen.events).toEqual(['cancel pairing', 'stop', 'open', 'refresh', 'start'])
  })

  it('tells every window what now holds, after another look at who is trusted', async () => {
    const { service, seen } = serviceWith()
    await service.start()
    seen.events.length = 0
    await service.announceChange()
    expect(seen.events).toEqual(['refresh'])
    expect(seen.told).toEqual([await service.state()])
  })
})

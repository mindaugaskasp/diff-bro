import type { LanSettings } from '../Domain/Setting/LanSettings'
import { shownPeers } from '../Domain/Peer/shownPeers'
import { silencedBy } from '../Domain/Notification/silencedBy'
import type { LanState } from './LanState'
import { patchedSettings } from './patchedSettings'
import type { SettingsFile } from './Ports/SettingsFile'
import type { Identity, Sharing } from './Ports/Sharing'
import type { Pairing } from './pairingOver'
import type { Session } from './Ports/Session'
import type { SettingsPatch } from './SettingsPatch'

// What is started under one identity key, as far as Settings acts on it.
export interface Started {
  readonly session: Session
  readonly pairing: Pick<Pairing, 'cancelAll'>
}

export interface SharingPorts<TRuntime extends Started> {
  readonly files: SettingsFile
  readonly sharing: Sharing
  readonly computerName: () => Promise<string>
  // Wires a session and what runs over it; nothing is open until it is started.
  readonly openRuntime: (settings: LanSettings, identity: Identity) => TRuntime
  readonly refreshSenders: () => Promise<void>
  readonly tellWindows: (channel: 'lan:changed', state: LanState) => void
  readonly now: () => number
}

const OFF: LanSettings = {
  isEnabled: false,
  isVisible: false,
  hasPopups: true,
  silencedUntil: 0,
  name: ''
}

// Sharing as Settings sees it: the settings, the computers seen, and the one
// runtime that is started. A new identity key restarts it.
export class SharingService<TRuntime extends Started> {
  private runtime: TRuntime | null = null
  private kept: LanSettings | null = null
  private computerName = ''
  private startedFp: string | null = null

  public constructor(private readonly ports: SharingPorts<TRuntime>) {}

  public current(): TRuntime | null {
    return this.runtime
  }

  public async start(): Promise<void> {
    const { files, sharing, computerName, openRuntime, refreshSenders } = this.ports
    this.computerName = await computerName()
    this.kept = files.settings(this.computerName)
    const identity = await sharing.identity()
    this.startedFp = identity.pub.fingerprint
    this.runtime = openRuntime(this.kept, identity)
    await refreshSenders()
    await this.runtime.session.start()
  }

  public async restartOnNewKey(): Promise<void> {
    const { pub } = await this.ports.sharing.identity()
    if (!this.runtime || pub.fingerprint === this.startedFp) return
    this.runtime.pairing.cancelAll()
    await this.runtime.session.stop()
    await this.start()
  }

  public async state(): Promise<LanState> {
    const trusted = await this.ports.sharing.trustedKeys()
    const session = this.runtime?.session
    return {
      ...this.settings(),
      isOnline: session?.isOnline() ?? false,
      peers: shownPeers(session?.peers() ?? [], trusted)
    }
  }

  public update(patch: SettingsPatch): Promise<LanState> {
    return this.keep(patchedSettings(this.settings(), patch, this.computerName))
  }

  public silence(choice: unknown): Promise<LanState> {
    return this.keep(silencedBy(this.settings(), choice, this.ports.now()))
  }

  // Every window is told what now holds, after another look at the trust store.
  public async announceChange(): Promise<void> {
    await this.ports.refreshSenders()
    this.ports.tellWindows('lan:changed', await this.state())
  }

  private settings(): LanSettings {
    return this.runtime?.session.settings() ?? this.kept ?? OFF
  }

  // Turning sharing off ends every request that was going.
  private async keep(next: LanSettings): Promise<LanState> {
    this.kept = next
    if (!next.isEnabled) this.runtime?.pairing.cancelAll()
    this.ports.files.keep(next)
    await this.runtime?.session.apply(next)
    return this.state()
  }
}

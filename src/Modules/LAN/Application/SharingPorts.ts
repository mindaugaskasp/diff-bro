import type { LanSettings } from '../Domain/Setting/LanSettings'
import type { LanState } from './LanState'
import type { Identity } from './Ports/Identity'
import type { SettingsFile } from './Ports/SettingsFile'
import type { Sharing } from './Ports/Sharing'
import type { Started } from './Started'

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

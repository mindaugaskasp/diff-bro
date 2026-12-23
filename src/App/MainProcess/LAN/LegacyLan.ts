import type { LanPorts } from '../../../Modules/LAN/index'

// An answer of the legacy main process, whose shape is its own.
type LegacyAnswer = unknown

// What App/MainProcess's lanLent lends: Sharing's identity, trust store and
// sealing under their own names, and Electron's windows and clipboard.
export interface LegacyLan {
  readonly ['getIdentity']: () => Promise<LegacyAnswer>
  readonly decryptionIdentities: () => Promise<LegacyAnswer>
  readonly ['readTrusted']: () => Promise<LegacyAnswer>
  readonly storeTrusted: (key: unknown, fingerprint: string, label: string) => Promise<unknown>
  readonly removeTrusted: (fingerprint: string) => Promise<unknown>
  readonly checkedTrustedName: (fingerprint: string, label: string) => Promise<LegacyAnswer>
  readonly pairingKeyText: (pub: unknown) => string
  readonly parsePairingKey: (text: string) => LegacyAnswer
  readonly sealEntry: (entry: unknown, sender: unknown, recipients: unknown) => LegacyAnswer
  readonly openSealedWith: (sealed: unknown, identities: unknown, trusted: unknown) => LegacyAnswer
  readonly ttlError: (entry: unknown) => string | null
  readonly isSecretSnippet: (snippetId: string) => boolean
  readonly profileFile: (name: string) => string
  readonly platform: string
  readonly env: Readonly<Record<string, string | undefined>>
  readonly hostname: () => string
  readonly run: (file: string, args: string[]) => Promise<string>
  readonly clipboardText: () => Promise<string>
  readonly tellWindows: (channel: string, told: unknown) => void
  readonly appendLog: (entry: { source: string; level?: string; message: string }) => void
  readonly onIdentityPersisted: (listener: () => void) => void
  // Stand-ins for the sockets, where a test needs none opened.
  readonly sockets?: LanPorts['sockets']
  readonly connect?: LanPorts['connect']
}

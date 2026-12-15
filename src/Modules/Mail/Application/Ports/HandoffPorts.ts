import type { Result } from '../../../../Shared/Kernel/Result'

export interface Addressee {
  readonly label: string
  readonly email: string
}

// A recipient the trust store does not know, or one it holds no address for.
interface AddressRefusal {
  readonly code: string
  readonly who?: string[] | undefined
}

type SealOutcome =
  | { readonly kind: 'sealed'; readonly path: string }
  // The save dialog was dismissed: nothing was written.
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'refused'; readonly code: string }

interface PublicKeyFile {
  readonly name: string
  readonly bytes: Uint8Array
  readonly label: string
  readonly fingerprint: string
}

interface Question {
  readonly message: string
  readonly detail: string
  readonly confirmLabel: string
  readonly cancelLabel: string
}

// Everything the hand-off reaches outside itself. Sharing still owns the trust
// store, the sealer and the identity key; the App shell owns the link policy.
export interface HandoffPorts {
  // Addresses come from the trust store, never from the renderer.
  readonly addressesFor: (
    fingerprints: readonly string[]
  ) => Promise<Result<readonly Addressee[], AddressRefusal>>
  readonly sealAndWrite: (entry: unknown, fingerprints: readonly string[]) => Promise<SealOutcome>
  // Refused with a code when the identity key cannot be read.
  readonly publicKeyFile: (label: string | null) => Promise<Result<PublicKeyFile, string>>
  readonly stageFile: (name: string, bytes: Uint8Array) => Promise<Result<string, string>>
  readonly copyPath: (path: string) => Promise<Result<unknown, string>>
  readonly isSafeMailtoUrl: (url: string, isUnaddressedAllowed: boolean) => boolean
  // Asked in a box on the window the request came from.
  readonly isConfirmed: (caller: unknown, question: Question) => Promise<boolean>
  // Rejects on a machine with no mail app.
  readonly openExternal: (url: string) => Promise<void>
  readonly revealFile: (path: string) => void
  readonly translate: (key: string, named?: Readonly<Record<string, string>>) => string
}

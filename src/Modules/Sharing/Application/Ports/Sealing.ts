import type { KeptIdentity } from '../../Domain/Identity/KeptIdentity'
import type { TrustedKey } from '../../Domain/Trust/TrustedKey'

// What opening a sealed file comes to, in the shape the channels have always
// answered with.
export type OpenedDiff =
  | { readonly ok: true; readonly entry: unknown; readonly from: string; readonly signer: string }
  | {
      readonly ok?: never
      readonly error: string
      readonly from?: string
      readonly signer?: string
    }

// The sealing crypto, as the services that write and read sealed files ask
// for it.
export interface Sealing {
  sealEntry(
    entry: unknown,
    signer: { priv: { sign: string }; fingerprint: string },
    recipients: readonly TrustedKey[]
  ): object
  shareFilename(file: unknown): string
  openSealedWith(
    file: unknown,
    identities: readonly KeptIdentity[],
    trusted: readonly TrustedKey[]
  ): OpenedDiff
}

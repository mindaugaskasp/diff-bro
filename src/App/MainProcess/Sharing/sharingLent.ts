import { keyFileName } from '../../../Modules/Sharing/index'
import { isKeptIdentity } from './isKeptIdentity'
import { isPublicKey } from './isPublicKey'
import { SHARING } from './sharing'

type Sharing = typeof SHARING
type Sealable = Parameters<Sharing['sealAndWrite']>[0]

// The identity is whatever legacy main handed over; Sharing seals only with one it keeps.
export interface Sealing {
  readonly entry: Sealable['entry']
  readonly recipientFps: Sealable['fingerprints']
  readonly identity: unknown
}

export type Removed =
  { readonly ok: true } | { readonly ok: false; readonly error: 'unknown-recipient' }

// Sharing under the names the rest of legacy main calls it by.
export const SHARING_LENT = {
  ['getIdentity']: async (): ReturnType<Sharing['identity']> => SHARING.identity(),
  decryptionIdentities: async (): ReturnType<Sharing['openingIdentities']> =>
    SHARING.openingIdentities(),
  pubWithLabel: async (label: unknown): ReturnType<Sharing['namedPublicKey']> =>
    SHARING.namedPublicKey(label),
  keyFileBasename: keyFileName,
  ['readTrusted']: async (): ReturnType<Sharing['trustedKeys']> => SHARING.trustedKeys(),
  // A key handed no name is kept under its fingerprint.
  storeTrusted: async (key: unknown, fingerprint: string, label: string): Promise<void> => {
    if (!isPublicKey(key)) throw new Error('not a public key')
    return SHARING.storeTrusted(key, fingerprint, label || fingerprint)
  },
  checkedTrustedName: async (
    ...[fingerprint, label]: Parameters<Sharing['checkedTrustedName']>
  ): ReturnType<Sharing['checkedTrustedName']> => SHARING.checkedTrustedName(fingerprint, label),
  addressesFor: async (fingerprints: unknown): ReturnType<Sharing['addressesFor']> =>
    SHARING.addressesFor(fingerprints),
  onIdentityPersisted: (listener: () => void): void => {
    SHARING.onIdentityChanged(listener)
  },
  removeTrusted: async (fingerprint: unknown): Promise<Removed> =>
    (await SHARING.isTrustRemoved(fingerprint))
      ? { ok: true }
      : { ok: false, error: 'unknown-recipient' },
  sealAndWrite: async ({
    entry,
    recipientFps,
    identity
  }: Sealing): ReturnType<Sharing['sealAndWrite']> => {
    if (!isKeptIdentity(identity)) throw new Error('not an identity Sharing keeps')
    return SHARING.sealAndWrite({ entry, fingerprints: recipientFps, identity })
  }
}

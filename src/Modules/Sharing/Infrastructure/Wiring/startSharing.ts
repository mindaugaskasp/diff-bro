import type { Route } from '../../../../Shared/Ipc/route'
import type { Reachable } from '../../Application/AddressService'
import type { Written } from '../../Application/DiffShareService'
import { namedPublicKey } from '../../Application/namedPublicKey'
import type { KeptIdentity } from '../../Domain/Identity/KeptIdentity'
import type { PublicKey } from '../../Domain/PublicKey/PublicKey'
import type { TrustedKey } from '../../Domain/Trust/TrustedKey'
import { diffRoutes } from '../Sealing/diffRoutes'
import { identityRoutes } from '../Identity/identityRoutes'
import type { SharingPorts } from './SharingPorts'
import { sharingServices } from './sharingServices'
import { trustRoutes } from '../Trust/trustRoutes'
import type { Sealable } from '../../Application/Sealable'

// Sealed diff sharing: this machine's identity, the keys it trusts, and the
// files that pass between peers. Other parts of main reach the identity and
// the trust store here; a window reaches them only through the channels.
export interface SharingModule {
  readonly routes: Route[]
  readonly identity: () => Promise<KeptIdentity>
  // Every key this machine can open with: the current one, then the retired.
  readonly openingIdentities: () => Promise<KeptIdentity[]>
  // The public half under a valid name; throws a name refusal.
  readonly namedPublicKey: (label: unknown) => Promise<KeptIdentity['pub'] & { label: string }>
  readonly trustedKeys: () => Promise<TrustedKey[]>
  readonly storeTrusted: (key: PublicKey, fingerprint: string, label: string) => Promise<void>
  // Whether there was such a key to remove.
  readonly isTrustRemoved: (fingerprint: unknown) => Promise<boolean>
  // The name tidied, or why it may not be used.
  readonly checkedTrustedName: (
    fingerprint: unknown,
    label: unknown
  ) => Promise<{ label: string } | { error: string }>
  readonly addressesFor: (fingerprints: unknown) => Promise<Reachable>
  readonly sealAndWrite: (sealable: Sealable) => Promise<Written>
  // The trusted key that signed a key's rotation record, by name, or null.
  readonly voucherOf: (key: unknown) => Promise<string | null>
  readonly onIdentityChanged: (listener: () => void) => void
}

export function startSharing(ports: SharingPorts): SharingModule {
  const listeners = new Set<() => void>()
  const services = sharingServices(ports, () => {
    for (const listener of listeners) listener()
  })
  const { store, rotation, trust, addresses, diffs, offers } = services
  return {
    routes: [...identityRoutes(services), ...trustRoutes(services), ...diffRoutes(services)],
    identity: () => store.identity(),
    openingIdentities: () => rotation.openingIdentities(),
    namedPublicKey: (label) => namedPublicKey(store, label),
    trustedKeys: () => trust.trustedKeys(),
    storeTrusted: (key, fingerprint, label) => trust.store(key, fingerprint, label),
    isTrustRemoved: async (fingerprint) => (await trust.remove(fingerprint)).ok,
    checkedTrustedName: async (
      fingerprint,
      label
    ): Promise<{ label: string } | { error: string }> => {
      const named = await trust.checkedName(fingerprint, label)
      return named.ok ? { label: named.value } : { error: named.error }
    },
    addressesFor: (fingerprints) => addresses.addressesFor(fingerprints),
    sealAndWrite: (sealable) => diffs.sealAndWrite(sealable),
    voucherOf: (key) => offers.vouchedBy(key),
    onIdentityChanged: (listener): void => void listeners.add(listener)
  }
}

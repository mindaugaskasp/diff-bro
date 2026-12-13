import { AddressService } from '../../Application/AddressService'
import { ArchiveService } from '../../Application/ArchiveService'
import { DiffShareService } from '../../Application/DiffShareService'
import { IdentityStoreService } from '../../Application/IdentityStoreService'
import { KeyHandoutService } from '../../Application/KeyHandoutService'
import { KeyOfferService } from '../../Application/KeyOfferService'
import { RotationService } from '../../Application/RotationService'
import { TrustStoreService } from '../../Application/TrustStoreService'
import { encodePublicKey } from '../PublicKey/encodePublicKey'
import { identityCrypto } from '../Identity/identityCrypto'
import { IdentityFilesGateway } from '../Identity/IdentityFilesGateway'
import { keyReader } from '../PublicKey/keyReader'
import { sealing } from '../Sealing/sealing'
import { ShareFilesGateway } from '../Sealing/ShareFilesGateway'
import type { SharingPorts } from './SharingPorts'
import type { ServiceSet } from './ServiceSet'
import { TrustFileGateway } from '../Trust/TrustFileGateway'
import { vettingWith } from '../Archive/vettingWith'

interface Kept {
  readonly store: IdentityStoreService
  readonly rotation: RotationService
  readonly trust: TrustStoreService
  readonly trustFile: TrustFileGateway
}

// The identity and the trust store over the storage folder's files.
function keptServices(ports: SharingPorts, announceChange: () => void): Kept {
  const files = new IdentityFilesGateway(ports.fileAt)
  const trustFile = new TrustFileGateway(() => ports.fileAt('trusted-keys.json'))
  const identity = { keychain: ports.keychain, files, crypto: identityCrypto, announceChange }
  const store = new IdentityStoreService(identity)
  const rotation = new RotationService({ store, crypto: identityCrypto, files })
  return { store, rotation, trustFile, trust: new TrustStoreService(trustFile, Date.now) }
}

// Every service of the module.
export function sharingServices(ports: SharingPorts, announceChange: () => void): ServiceSet {
  const { desktop, translate, addresses, archive } = ports
  const { store, rotation, trust, trustFile } = keptServices(ports, announceChange)
  const files = new ShareFilesGateway()
  const shared = { rotation, trust, files, desktop, translate }
  const handing = { identity: store, desktop, files, encodeKey: encodePublicKey, translate }
  return {
    store,
    rotation,
    trust,
    handout: new KeyHandoutService(handing),
    addresses: new AddressService(trustFile, addresses),
    offers: new KeyOfferService({ identity: store, trust, reader: keyReader, desktop, translate }),
    diffs: new DiffShareService({ ...shared, sealing }),
    archive: new ArchiveService({
      ...shared,
      identity: store,
      archive,
      vetting: vettingWith(addresses)
    })
  }
}

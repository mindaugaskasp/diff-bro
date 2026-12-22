import type { Route } from '../../Shared/Ipc/route'
import { type SyncRoute, syncRoute } from '../../Shared/Ipc/syncRoute'
import type { KeyMaterial } from '../../Shared/Kernel/KeyMaterial'
import { ok } from '../../Shared/Kernel/ok'
import { CipherService } from './Application/CipherService'
import { StorageFolderService } from './Application/StorageFolderService'
import { StoreService } from './Application/StoreService'
import { VaultKeyService } from './Application/VaultKeyService'
import { storedTextChannel } from './Contract/StoredTextChannel'
import { keyCodec } from './Infrastructure/keyCodec'
import { KeyFileGateway } from './Infrastructure/KeyFileGateway'
import { openText } from './Infrastructure/openText'
import { sealText } from './Infrastructure/sealText'
import { StorageFolderGateway } from './Infrastructure/StorageFolderGateway'
import { StoreFilesGateway } from './Infrastructure/StoreFilesGateway'
import type { VaultPorts } from './Infrastructure/VaultPorts'
import { vaultRoutes } from './Infrastructure/vaultRoutes'

export { diffBinding } from './Domain/diffBinding'
export { entriesOf } from './Domain/entriesOf'
export { isSecretEntry } from './Domain/isSecretEntry'
export { parsedStore } from './Domain/parsedStore'
export { snippetBinding } from './Domain/snippetBinding'
export { snippetBindingV2 } from './Domain/snippetBindingV2'
export { openText } from './Infrastructure/openText'
export { proposalInbox } from './Infrastructure/proposalInbox'
export { scryptDeriver } from './Infrastructure/scryptDeriver'
export type { VaultPorts } from './Infrastructure/VaultPorts'

// The encrypted local store: the key, the cipher, the named stores a window
// keeps, and the folder all of it lives in.
export interface VaultModule {
  readonly routes: Route[]
  readonly syncRoutes: SyncRoute[]
  // The key never crosses a channel; main's own code asks for it here.
  readonly key: () => Promise<KeyMaterial>
  readonly existingKey: () => Promise<KeyMaterial>
  readonly folder: () => string
  readonly fileAt: (name: string) => string
  readonly settings: () => Readonly<Record<string, unknown>>
  readonly storeText: (name: 'snippets' | 'vault') => string | null
  // Saves leave main's thread, so a quit asks whether any is still to land.
  readonly hasUnwrittenStores: () => boolean
  readonly settleStores: () => Promise<void>
}

export function startVault(ports: VaultPorts): VaultModule {
  const storage = new StorageFolderGateway(ports.profile)
  const keys = new VaultKeyService({
    keychain: ports.keychain,
    file: new KeyFileGateway(() => storage.fileAt('vault.key')),
    codec: keyCodec
  })
  const stores = new StoreService(
    new StoreFilesGateway((name) => storage.fileAt(name)),
    ports.offerBackup
  )
  const cipher = new CipherService(() => keys.key(), { seal: sealText, open: openText })
  const settleStores = async (): Promise<void> => {
    await stores.settle()
    stores.forgetSettings()
  }
  const folder = new StorageFolderService({ ...ports, storage, settleStores })
  return {
    routes: vaultRoutes({ cipher, stores, folder }),
    syncRoutes: [syncRoute(storedTextChannel, ({ name }) => ok(stores.text(name)))],
    key: () => keys.key(),
    existingKey: () => keys.existingKey(),
    folder: () => storage.folder(),
    fileAt: (name) => storage.fileAt(name),
    settings: () => stores.settings(),
    storeText: (name) => stores.text(name),
    hasUnwrittenStores: () => stores.hasUnwritten(),
    settleStores: async () => stores.settle()
  }
}

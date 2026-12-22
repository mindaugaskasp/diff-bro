import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { CipherService } from '../Application/CipherService'
import type { StorageFolderService } from '../Application/StorageFolderService'
import type { StoreService } from '../Application/StoreService'
import { chooseStorageFolderChannel } from '../Contract/ChooseStorageFolderChannel'
import { openTextChannel } from '../Contract/OpenTextChannel'
import { relaunchAppChannel } from '../Contract/RelaunchAppChannel'
import { resetStorageFolderChannel } from '../Contract/ResetStorageFolderChannel'
import { revealStorageFolderChannel } from '../Contract/RevealStorageFolderChannel'
import { revealStoreChannel } from '../Contract/RevealStoreChannel'
import { saveStoreChannel } from '../Contract/SaveStoreChannel'
import { sealTextChannel } from '../Contract/SealTextChannel'
import { storageFolderChannel } from '../Contract/StorageFolderChannel'

export interface RouteDeps {
  readonly cipher: CipherService
  readonly stores: StoreService
  readonly folder: StorageFolderService
}

function folderRoutes(folder: StorageFolderService): Route[] {
  return [
    route(storageFolderChannel, () => ok(folder.location())),
    route(chooseStorageFolderChannel, () => folder.choose()),
    route(resetStorageFolderChannel, () => folder.reset()),
    route(revealStorageFolderChannel, () => {
      folder.reveal()
      return ok(null)
    }),
    route(revealStoreChannel, ({ name }) => folder.revealStore(name)),
    route(relaunchAppChannel, async () => {
      await folder.relaunch()
      return ok(null)
    })
  ]
}

// A key that cannot be had is thrown as a domain error, which the channel
// answers as its own error, apart from an entry that does not open.
export function vaultRoutes({ cipher, stores, folder }: RouteDeps): Route[] {
  return [
    route(sealTextChannel, async ({ plaintext, aad }) => ok(await cipher.seal(plaintext, aad))),
    route(openTextChannel, async ({ box, aad }) => ok(await cipher.open(box, aad))),
    route(saveStoreChannel, async ({ name, contents }) => {
      await stores.keep(name, contents)
      return ok(null)
    }),
    ...folderRoutes(folder)
  ]
}

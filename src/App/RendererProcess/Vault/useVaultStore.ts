import { type VaultClient, createVaultStore } from '../../../Modules/Vault/renderer'
import { persistence } from '../Persistence/persistence'
import { vaultDesk } from './vaultDesk'
import { vaultSharing } from './vaultSharing'
import { provideVaultStore } from './vaultStoreRef'

const client: VaultClient = {
  sealText: (request) => window.api.sealText(request),
  openText: (request) => window.api.openText(request)
}

export const useVaultStore = createVaultStore({
  client,
  persistence,
  desk: vaultDesk,
  sharing: vaultSharing
})

provideVaultStore(useVaultStore)

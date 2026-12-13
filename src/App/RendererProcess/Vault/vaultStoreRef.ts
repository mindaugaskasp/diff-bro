import type { VaultStore } from '../../../Modules/Vault/renderer'

const holder: { use: (() => VaultStore) | null } = { use: null }

// Filled in by useVaultStore.ts as it loads.
export function provideVaultStore(use: () => VaultStore): void {
  holder.use = use
}

// The vault store, for the three core stores its desk is made of: importing
// it from them would be a cycle. Whatever shows a saved diff has loaded it.
export function vaultStore(): VaultStore {
  if (!holder.use) throw new Error('the vault store is not loaded')
  return holder.use()
}

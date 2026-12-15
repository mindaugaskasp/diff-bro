import { useTabsStore } from '../Tabs/useTabsStore'
import { useVaultStore } from './useVaultStore'

// Opens a saved diff by its id: one path for a row's click and for a row
// dropped on the comparison, so the two cannot drift. Answers whether it
// opened; it may be gone, or not open with the key there is.
export async function hasOpenedSavedDiff(entryId: string): Promise<boolean> {
  const vault = useVaultStore()
  const entry = vault.entries.find((saved) => saved.id === entryId)
  if (!entry) return false
  const payload = await vault.load(entryId)
  if (!payload) return false
  // Keyed by the vault's id, so opening it twice brings the tab forward.
  useTabsStore().open(payload, { diffSaved: true, entryId, name: entry.name })
  return true
}

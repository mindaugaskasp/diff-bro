// The app around the store: the tag registry, the tabs and the new-row mark.
export interface VaultDesk {
  // What the registry gives back is what a diff is tagged with.
  registerTags(tags: readonly unknown[], colors?: object): string[]
  forgetEntry(id: string): void
  markNewRow(id: string): void
  // What is stored is there but no vault: a write would replace it.
  isVaultUnreadable(): boolean
  notify(text: string): void
}

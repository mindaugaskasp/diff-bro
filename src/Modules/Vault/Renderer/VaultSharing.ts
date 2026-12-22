import type { SavedDiff } from '../Domain/SavedDiff'
import type { Draft } from './Draft'
import type { Fields } from './Fields'

// Sharing's: the sealable shape, the keep ceiling and its file dialogs.
export interface VaultSharing {
  ttlSpan(hours: number): number
  sealableFromEntry(entry: SavedDiff, payload: unknown): Fields
  sealableFromDraft(draft: Draft): Fields
  // Each answers in Sharing's own shape: ok when a file was written or read.
  exportSealed(sealable: Fields, fingerprints: readonly string[]): Promise<Fields>
  importSealed(): Promise<Fields>
  importSealedFrom(path: string): Promise<Fields>
}

import type { TrustedKey } from '../../Domain/Trust/TrustedKey'

export interface TrustFile {
  // Every entry the file holds; none for a file that is missing or is no list.
  keys(): Promise<TrustedKey[]>
  keep(keys: readonly TrustedKey[]): Promise<void>
}

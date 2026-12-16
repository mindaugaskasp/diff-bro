import type { Result } from '../../../../Shared/Kernel/Result'

type Fields = Readonly<Record<string, unknown>>

// The configuration archive, which is the Backup module's to seal and open.
export interface Archive {
  sealConfig(bundle: Fields, passphrase: string): Promise<string>
  openConfig(blob: string, passphrase: unknown): Promise<Result<Fields, string>>
  // Writes where the terminal's `diffbro backup <path>` named, or refuses.
  zipArchive(blob: string): Result<string, string>
}

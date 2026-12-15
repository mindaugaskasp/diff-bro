import type { Result } from '../../../../Shared/Kernel/Result'

export interface StoredBackup {
  readonly name: string
  readonly bytes: number
}

// The folder rolling backups live in. Every method answers; none throws for a
// folder or a file that is not there.
export interface BackupFolder {
  // Every file in the folder, backup or not.
  files(): StoredBackup[]
  // Made if missing. The file is the owner's to read and nobody else's.
  store(name: string, text: string): Result<null, 'failed'>
  // Null when the file cannot be read.
  textOf(name: string): string | null
  remove(name: string): Result<null, 'failed'>
}

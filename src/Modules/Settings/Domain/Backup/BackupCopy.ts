// One rolling backup, by the name main keeps it under.
export interface BackupCopy {
  readonly name: string
  readonly at: number
  readonly bytes: number
}

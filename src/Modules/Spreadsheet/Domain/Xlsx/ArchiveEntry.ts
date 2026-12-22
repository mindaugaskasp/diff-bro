export interface ArchiveEntry {
  readonly name: string
  readonly packedSize: number
  // What the archive's own header claims the entry inflates to.
  readonly size: number
}

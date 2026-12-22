// A computer that announced itself, as it is listed.
export interface PeerRow {
  readonly fp: string
  readonly name: string
  // The protocol it speaks: an older one is listed as needing an update.
  readonly version: number
}

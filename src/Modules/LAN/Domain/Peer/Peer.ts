// A computer that announced itself, as it is listed.
export interface PeerRow {
  readonly fp: string
  readonly name: string
  // The protocol it speaks: an older one is listed as needing an update.
  readonly version: number
}

// One announcement heard: who, where, and for how long it holds.
export interface Sighting extends PeerRow {
  readonly port: number
  readonly address: string
  readonly ttl: number
}

export interface Endpoint {
  readonly address: string
  readonly port: number
}

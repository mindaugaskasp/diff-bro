import type { Sighting } from '../../Domain/Peer/Sighting'

// A peer as discovery heard it: where it is reached, and where its packet came from.
export interface Heard extends Sighting {
  readonly source: string
  readonly addr?: string | undefined
}

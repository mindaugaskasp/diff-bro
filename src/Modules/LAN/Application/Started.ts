import type { Pairing } from './Pairing'
import type { Session } from './Ports/Session'

// What is started under one identity key, as far as Settings acts on it.
export interface Started {
  readonly session: Session
  readonly pairing: Pick<Pairing, 'cancelAll'>
}

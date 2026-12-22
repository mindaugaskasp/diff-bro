import type { Header } from '../../Domain/Frame/Header'

export interface Frame {
  readonly header: Header
  readonly body: Uint8Array | null
}

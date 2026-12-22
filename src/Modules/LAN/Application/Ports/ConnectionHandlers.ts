import type { Header } from '../../Domain/Frame/Header'
import type { Connection } from './Connection'
import type { Frame } from './Frame'

export interface ConnectionHandlers {
  readonly onFrame: (frame: Frame, connection: Connection) => void
  readonly onClose?: ((connection: Connection) => void) | undefined
  // Asked once a frame's header is in, before its body is kept.
  readonly isAccepted?: ((header: Header) => boolean) | undefined
}

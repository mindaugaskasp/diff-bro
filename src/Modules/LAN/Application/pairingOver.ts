import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { PairingAdderService } from './PairingAdderService'
import type { PairingBookService } from './PairingBookService'
import type { PairingHolderService } from './PairingHolderService'
import type { Pairing } from './Pairing'

export interface PairingParts {
  readonly book: PairingBookService
  readonly adder: PairingAdderService
  readonly holder: PairingHolderService
}

// Both sides of adding someone, over one book of requests. A cancel tells
// the other side, and not the screen it was pressed on.
export function pairingOver({ book, adder, holder }: PairingParts): Pairing {
  return {
    add: (peerFp, name) => adder.add(peerFp, name),
    submitCode: (id, code) => adder.submitCode(id, code),
    cancel: (id): Result<null, 'no-request'> => {
      const request = book.find(id)
      if (!request) return err('no-request')
      request.connection?.send({ type: 'add-result', ['result']: 'cancelled' })
      book.finish(request, 'cancelled', true)
      return ok(null)
    },
    confirm: (id, isAccepted) => holder.confirm(id, isAccepted),
    cancelAll: (): void => {
      book.finishAll('connection-lost')
    },
    receive: (frame, connection): void => {
      holder.receive(frame, connection)
    },
    hangUp: (connection): void => {
      holder.hangUp(connection)
    }
  }
}

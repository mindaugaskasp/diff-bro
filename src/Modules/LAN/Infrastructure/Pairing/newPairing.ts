import { PairingAdderService } from '../../Application/PairingAdderService'
import { PairingBookService } from '../../Application/PairingBookService'
import { PairingHolderService } from '../../Application/PairingHolderService'
import { type Pairing, pairingOver } from '../../Application/pairingOver'
import type { PairingPorts } from '../../Application/Ports/PairingPorts'

export function newPairing(ports: PairingPorts): Pairing {
  const book = new PairingBookService(ports)
  return pairingOver({
    book,
    adder: new PairingAdderService(ports, book),
    holder: new PairingHolderService(ports, book)
  })
}

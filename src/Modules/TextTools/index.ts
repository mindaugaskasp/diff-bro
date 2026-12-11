import type { Route } from '../../Shared/Ipc/route'
import type { KeyDeriver } from './Application/Ports/KeyDeriver'
import { TextCryptService } from './Application/TextCryptService'
import { decryptTextRawRoute } from './Infrastructure/decryptTextRawRoute'
import { decryptTextRoute } from './Infrastructure/decryptTextRoute'
import { encryptTextRoute } from './Infrastructure/encryptTextRoute'
import { type ChecksumPorts, hashFileRoute } from './Infrastructure/hashFileRoute'
import { type HashText, hashTextRoute } from './Infrastructure/hashTextRoute'
import { NodeCipherGateway } from './Infrastructure/NodeCipherGateway'

export type { KdfCost, KeyDeriver } from './Application/Ports/KeyDeriver'

export interface TextToolsPorts extends ChecksumPorts {
  readonly hashText: HashText
  readonly keyDeriver: KeyDeriver
}

export function textToolsRoutes(ports: TextToolsPorts): Route[] {
  const crypt = new TextCryptService(ports.keyDeriver, new NodeCipherGateway())
  return [
    hashTextRoute(ports.hashText),
    hashFileRoute(ports),
    encryptTextRoute(crypt),
    decryptTextRoute(crypt),
    decryptTextRawRoute(crypt)
  ]
}

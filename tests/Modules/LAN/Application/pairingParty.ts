import { PairingAdderService } from '../../../../src/Modules/LAN/Application/PairingAdderService'
import { PairingBookService } from '../../../../src/Modules/LAN/Application/PairingBookService'
import { PairingHolderService } from '../../../../src/Modules/LAN/Application/PairingHolderService'
import type { Codes } from '../../../../src/Modules/LAN/Application/Ports/Codes'
import type { Connection } from '../../../../src/Modules/LAN/Application/Ports/Connection'
import type { PairingPorts } from '../../../../src/Modules/LAN/Application/Ports/PairingPorts'
import type { PairingView } from '../../../../src/Modules/LAN/Application/PairingView'
import type { ConnectionHandlers } from '../../../../src/Modules/LAN/Application/Ports/ConnectionHandlers'

// Codes that can be read: a nonce is its own commitment, and the code names both sides.
const codes: Codes = {
  newNonce: () => 'nonce',
  commitmentOf: (nonce) => `commit:${nonce}`,
  isRevealValid: (commit, nonce) => commit === `commit:${String(nonce)}`,
  pairingCode: ({ holderFp, adderFp }) => `${holderFp.slice(0, 3)}${adderFp.slice(0, 3)}`,
  confirmCode: (code) => `confirm:${code}`,
  isCodeMatch: (expected, typed) => expected === typed
}

export interface Party {
  readonly adder: PairingAdderService
  readonly holder: PairingHolderService
  readonly book: PairingBookService
  readonly views: PairingView[]
  readonly stored: string[]
  readonly logLines: string[]
  readonly handlers: ConnectionHandlers[]
}

// One side of a pairing, over a connection the test holds.
export function partyOf(fingerprint: string, changes: Partial<PairingPorts> = {}): Party {
  const views: PairingView[] = []
  const stored: string[] = []
  const logLines: string[] = []
  const handlers: ConnectionHandlers[] = []
  const ports: PairingPorts = {
    identity: { fp: fingerprint, keyText: `key-${fingerprint}`, name: () => 'Me' },
    codes,
    connect: () => Promise.reject(new Error('gone')),
    parseKey: (text) => {
      if (!text.startsWith('key-')) throw new Error('bad key')
      return { fp: text.slice(4), key: text }
    },
    storeKey: (key, keyFp, name) => {
      stored.push(`${String(key)} as ${name} (${keyFp.slice(0, 2)})`)
      return Promise.resolve()
    },
    emit: (view) => void views.push(view),
    isVisible: () => true,
    isRequestAllowed: () => true,
    newId: () => 'request-1',
    timers: { set: () => null, clear: () => undefined },
    now: () => 0,
    log: (message) => void logLines.push(message),
    ...changes
  }
  const book = new PairingBookService(ports)
  const adder = new PairingAdderService(ports, book)
  return {
    adder,
    holder: new PairingHolderService(ports, book),
    book,
    views,
    stored,
    logLines,
    handlers
  }
}

// A connect that hands over a connection and keeps what would answer on it.
export function connectingTo(
  connection: Connection,
  kept: ConnectionHandlers[]
): PairingPorts['connect'] {
  return (_fingerprint, handlers) => {
    kept.push(handlers)
    return Promise.resolve(connection)
  }
}

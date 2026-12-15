// The one file that knows where pairing lives: how two computers add each
// other over a connection, and what each screen is told. The suite beside it
// was frozen through the conversion; only these bindings moved. Nothing here
// opens a socket: two parties are joined by a connection made of two halves.
import { randomUUID } from 'node:crypto'
import type { Result } from '../../../src/Shared/Kernel/Result'
import type { PairingPorts } from '../../../src/Modules/LAN/Application/Ports/PairingPorts'
import { newPairing } from '../../../src/Modules/LAN/Infrastructure/Pairing/newPairing'
import { pairingCodes } from '../../../src/Modules/LAN/Infrastructure/Pairing/pairingCodes'

type Fields = Readonly<Record<string, unknown>>

// How long a request may take, and how long it may go without a reveal: the
// suite lets timers of exactly these lengths run out.
export const PAIRING_MS = 120_000
export const REVEAL_MS = 10_000

// What a screen is told of a request, at each step.
interface View {
  readonly id: string
  readonly role: 'adder' | 'holder'
  readonly stage: string
  readonly fp: string
  readonly name: string
  readonly expiresAt: number
  // Shown on the holder's screen only, for the adder to type.
  readonly code?: string
  readonly confirm?: string
}

interface Handlers {
  readonly onFrame: (frame: { header: Fields; body: null }, wire: Wire) => void
  readonly onClose?: (wire: Wire) => void
}

// One half of a connection, recording what was done to it.
export interface Wire {
  readonly remote: string
  readonly sent: Fields[]
  readonly seen: { isClosed: boolean; handlers: Handlers | null }
  readonly send: (header: Fields) => void
  readonly close: () => void
  readonly destroy: () => void
}

function joinedWires(remote: string): [Wire, Wire] {
  const half = (): { remote: string; sent: Fields[]; seen: Wire['seen'] } => ({
    remote,
    sent: [],
    seen: { isClosed: false, handlers: null }
  })
  const [near, far] = [half(), half()]
  const joinHalf = (from: typeof near, other: typeof near): Wire => {
    const close = (): void => {
      if (from.seen.isClosed) return
      Object.assign(from.seen, { isClosed: true })
      queueMicrotask(() => {
        Object.assign(other.seen, { isClosed: true })
        from.seen.handlers?.onClose?.(from as Wire)
        other.seen.handlers?.onClose?.(other as Wire)
      })
    }
    const send = (header: Fields): void => {
      if (from.seen.isClosed) return
      from.sent.push(header)
      queueMicrotask(() => {
        if (!other.seen.isClosed)
          other.seen.handlers?.onFrame({ header, body: null }, other as Wire)
      })
    }
    return Object.assign(from, { send, close, destroy: close })
  }
  return [joinHalf(near, far), joinHalf(far, near)]
}

interface Kept {
  readonly keyFp: string
  readonly label: string
  readonly keyText: string
}

type Outcome = Fields

export interface Party {
  readonly fp: string
  readonly events: View[]
  readonly stored: Kept[]
  readonly logLines: string[]
  readonly last: () => View | undefined
  readonly add: (fp: string, name: string) => Promise<Outcome>
  readonly submitCode: (id: string, code: string) => Promise<Outcome>
  readonly cancel: (id: string) => Outcome
  readonly confirm: (id: string, isAccepted: boolean) => Promise<Outcome>
  // Every request ends as a lost connection: sharing was turned off.
  readonly dropAll: () => void
  // A frame arriving on a connection, and that connection closing.
  readonly receive: (header: Fields, wire: object) => void
  readonly hangUp: (wire: object) => void
  // Lets the timers of one length run out, or all of them.
  readonly runOut: (delayMs?: number) => void
}

export interface PartyOptions {
  readonly isVisible?: boolean
  readonly isRequestAllowed?: boolean
  // The key it sends, when not its own.
  readonly keyText?: string
  // Who it reaches when it adds someone.
  readonly reaches?: Party
  readonly connectFault?: Error
  // The name a relay writes into the reply on its way back.
  readonly relayedName?: string
  readonly willCloseAtOnce?: boolean
}

interface Timer {
  readonly run: () => void
  readonly delayMs: number
}

function fakeTimers(): {
  set: (run: () => void, delayMs: number) => Timer
  clear: (timer: Timer) => void
  runOut: (delayMs?: number) => void
} {
  const pending = new Set<Timer>()
  return {
    set: (run, delayMs): Timer => {
      const timer = { run, delayMs }
      pending.add(timer)
      return timer
    },
    clear: (timer) => void pending.delete(timer),
    runOut: (delayMs): void => {
      for (const timer of Array.from(pending)) {
        if (delayMs !== undefined && timer.delayMs !== delayMs) continue
        pending.delete(timer)
        timer.run()
      }
    }
  }
}

// An answer, read by meaning: what it told, or why it refused.
function outcomeOf(answer: Result<object | null, string>): Outcome {
  return answer.ok ? { ...answer.value } : { refusal: answer.error }
}

function connectOf(
  options: PartyOptions
): (fingerprint: string, handlers: Handlers) => Promise<Wire> {
  return (_fingerprint, handlers) => {
    if (options.connectFault) return Promise.reject(options.connectFault)
    const [mine, theirs] = joinedWires('192.168.1.9')
    const { relayedName, reaches } = options
    mine.seen.handlers =
      relayedName === undefined
        ? handlers
        : {
            ...handlers,
            onFrame: ({ header }, wire): void => {
              const rewritten =
                header['type'] === 'add-reply' ? { ...header, name: relayedName } : header
              handlers.onFrame({ header: rewritten, body: null }, wire)
            }
          }
    theirs.seen.handlers = {
      onFrame: ({ header }, wire): void => {
        reaches?.receive(header, wire)
      },
      onClose: (wire): void => {
        reaches?.hangUp(wire)
      }
    }
    if (options.willCloseAtOnce === true) setTimeout(() => handlers.onClose?.(mine), 0)
    return Promise.resolve(mine)
  }
}

const PAIRING_FRAMES = ['add-request', 'add-reveal', 'add-result']

export function party(fingerprint: string, name: string, options: PartyOptions = {}): Party {
  const events: View[] = []
  const stored: Kept[] = []
  const logLines: string[] = []
  const timers = fakeTimers()
  const ports: PairingPorts = {
    log: (message) => void logLines.push(message),
    identity: {
      fp: fingerprint,
      keyText: options.keyText ?? `key-${fingerprint}`,
      name: () => name
    },
    codes: pairingCodes,
    parseKey: (text) => {
      if (!text.startsWith('key-')) throw new Error('bad key')
      return { fp: text.slice(4), key: { text } }
    },
    storeKey: (key, keyFp, label) => {
      stored.push({ keyFp, label, keyText: (key as { text: string }).text })
      return Promise.resolve()
    },
    emit: (view) => void events.push(view),
    isVisible: () => options.isVisible ?? true,
    isRequestAllowed: () => options.isRequestAllowed ?? true,
    connect: connectOf(options) as never,
    newId: randomUUID,
    timers: timers as never,
    now: () => 1000
  }
  const pairing = newPairing(ports)
  return {
    fp: fingerprint,
    events,
    stored,
    logLines,
    last: () => events.at(-1),
    add: async (peerFp, peerName) => outcomeOf(await pairing.add(peerFp, peerName)),
    submitCode: (id, code) => Promise.resolve(outcomeOf(pairing.submitCode(id, code))),
    cancel: (id) => outcomeOf(pairing.cancel(id)),
    confirm: async (id, isAccepted) => outcomeOf(await pairing.confirm(id, isAccepted)),
    dropAll: (): void => {
      pairing.cancelAll()
    },
    receive: (header, wire): void => {
      if (PAIRING_FRAMES.includes(String(header['type']))) {
        pairing.receive({ header, body: null } as never, wire as never)
      }
    },
    hangUp: (wire): void => {
      pairing.hangUp(wire as never)
    },
    runOut: (delayMs): void => {
      timers.runOut(delayMs)
    }
  }
}

// A connection from an address to a party, as its listener would hand it over.
export function wireTo(holder: Party, remote: string): Wire {
  const [toHolder, fromStranger] = joinedWires(remote)
  toHolder.seen.handlers = { onFrame: (): void => undefined }
  fromStranger.seen.handlers = {
    onFrame: (): void => undefined,
    onClose: (): void => {
      holder.hangUp(toHolder)
    }
  }
  return toHolder
}

export function settledTurn(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

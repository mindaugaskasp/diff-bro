// The one file that knows where pairing lives: how two computers add each
// other over a connection, and what each screen is told. The suite beside it
// is frozen through the conversion; only these bindings move. Nothing here
// opens a socket: two parties are joined by a connection made of two halves.
import * as legacyPairing from '../../../src/main/lan/pairing.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

export const PAIRING_MS = legacyPairing.PAIRING_MS as number
export const REVEAL_MS = legacyPairing.REVEAL_MS as number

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

// Legacy answers say ok, matched and error; the suite reads them by meaning.
function outcomeOf(answer: unknown): Outcome {
  const legacy = answer as Fields
  const others = Object.entries(legacy).filter(([key]) => !['ok', 'matched', 'error'].includes(key))
  return {
    ...Object.fromEntries(others),
    ...(legacy['matched'] === undefined ? {} : { isMatched: legacy['matched'] }),
    ...(legacy['error'] === undefined ? {} : { refusal: legacy['error'] })
  }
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

const ROUTES: Readonly<Record<string, string>> = {
  'add-request': 'onRequest',
  'add-reveal': 'onReveal',
  'add-result': 'onResult'
}

export function party(fingerprint: string, name: string, options: PartyOptions = {}): Party {
  const events: View[] = []
  const stored: Kept[] = []
  const logLines: string[] = []
  const timers = fakeTimers()
  const pairing = ask(legacyPairing.createPairing, {
    log: (message: string) => logLines.push(message),
    identity: {
      fp: fingerprint,
      keyText: options.keyText ?? `key-${fingerprint}`,
      name: () => name
    },
    parseKey: (text: string) => {
      if (!text.startsWith('key-')) throw new Error('bad key')
      return { fp: text.slice(4), key: { text } }
    },
    storeKey: (key: { text: string }, keyFp: string, label: string) => {
      stored.push({ keyFp, label, keyText: key.text })
      return Promise.resolve()
    },
    emit: (view: View) => events.push(view),
    isVisible: () => options.isVisible ?? true,
    ['allowRequest']: () => options.isRequestAllowed ?? true,
    connect: connectOf(options),
    timers,
    now: () => 1000
  }) as Record<string, (...given: unknown[]) => unknown>
  return {
    fp: fingerprint,
    events,
    stored,
    logLines,
    last: () => events.at(-1),
    add: async (peerFp, peerName) => outcomeOf(await pairing['add']?.(peerFp, peerName)),
    submitCode: async (id, code) => outcomeOf(await pairing['submitCode']?.(id, code)),
    cancel: (id) => outcomeOf(pairing['cancel']?.(id)),
    confirm: async (id, isAccepted) => outcomeOf(await pairing['confirm']?.(id, isAccepted)),
    dropAll: () => void pairing['cancelAll']?.(),
    receive: (header, wire) =>
      void pairing[ROUTES[String(header['type'])] ?? '']?.({ header }, wire),
    hangUp: (wire) => void pairing['onClosed']?.(wire),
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

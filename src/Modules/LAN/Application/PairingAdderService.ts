import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { Header } from '../Domain/Frame/Header'
import type { PairingBookService } from './PairingBookService'
import type { PairingRequest } from './PairingRequest'
import { pairingViewOf } from './pairingViewOf'
import type { PairingPorts } from './Ports/PairingPorts'
import type { Stage } from './Stage'
import type { Frame } from './Ports/Frame'

type Parsed = ReturnType<PairingPorts['parseKey']>

const ENDED_AS: ReadonlyMap<unknown, Stage> = new Map([
  ['cancelled', 'cancelled'],
  ['expired', 'expired'],
  ['declined', 'declined']
])

const short = (fingerprint: string): string => fingerprint.slice(0, 8)

function fieldOf(fault: unknown, name: string): unknown {
  return typeof fault === 'object' && fault !== null ? Reflect.get(fault, name) : undefined
}

// The fault's code and the address it dialled, for the log.
function faultText(fault: unknown): string {
  const what = fieldOf(fault, 'code') ?? fieldOf(fault, 'message')
  const address = fieldOf(fault, 'address')
  const where = typeof address === 'string' ? `${address}:${String(fieldOf(fault, 'port'))}` : null
  return [what, where].filter((part) => typeof part === 'string' && part !== '').join(' ')
}

function unexpectedLine(request: PairingRequest, type: string, parsed: Parsed | null): string {
  const from = parsed ? ` from ${short(parsed.fp)}` : ''
  return `add ${short(request.peerFp)}: unexpected ${type} at ${request.stage}${from}`
}

// The side that asks to add someone. It commits to its nonce before it sees
// the holder's, types the code the holder shows, and stores nothing until the
// holder accepts.
export class PairingAdderService {
  public constructor(
    private readonly ports: PairingPorts,
    private readonly book: PairingBookService
  ) {}

  public async add(
    peerFp: string,
    name: string
  ): Promise<Result<{ id: string }, 'busy' | 'not-reachable'>> {
    const { codes, identity, emit } = this.ports
    if (this.book.isBusy('adder')) return err('busy')
    const request = this.book.open({
      role: 'adder',
      peerFp,
      name,
      nonce: codes.newNonce(),
      stage: 'connecting'
    })
    if (!(await this.isConnected(request))) return err('not-reachable')
    const commit = codes.commitmentOf(request.nonce)
    request.connection?.send({
      type: 'add-request',
      key: identity.keyText,
      name: identity.name(),
      commit
    })
    emit(pairingViewOf(request))
    return ok({ id: request.id })
  }

  // One wrong code ends the request on both sides.
  public submitCode(id: string, code: string): Result<{ isMatched: boolean }, 'no-request'> {
    const request = this.enteringCode(id)
    if (!request) return err('no-request')
    const isMatched = this.ports.codes.isCodeMatch(request.code, code)
    request.connection?.send({
      type: 'add-result',
      ['result']: isMatched ? 'matched' : 'mismatched'
    })
    if (isMatched) this.awaitConfirm(request)
    else this.book.finish(request, 'mismatch')
    return ok({ isMatched })
  }

  private enteringCode(id: string): PairingRequest | null {
    const request = this.book.find(id)
    return request?.role === 'adder' && request.stage === 'enter-code' ? request : null
  }

  private awaitConfirm(request: PairingRequest): void {
    const confirm = this.ports.codes.confirmCode(request.code)
    Object.assign(request, { stage: 'confirming', confirm })
    this.ports.emit(pairingViewOf(request))
  }

  private async isConnected(request: PairingRequest): Promise<boolean> {
    try {
      const connection = await this.ports.connect(request.peerFp, {
        onFrame: (frame) => {
          this.onFrame(request, frame)
        },
        onClose: () => {
          this.onClose(request)
        }
      })
      Object.assign(request, { connection })
    } catch (fault) {
      this.ports.log?.(`add ${short(request.peerFp)}: could not connect (${faultText(fault)})`)
      this.book.finish(request, 'connection-lost', true)
      return false
    }
    if (request.isDone) request.connection?.close()
    return !request.isDone
  }

  private onClose(request: PairingRequest): void {
    if (request.isStoring) return
    if (request.stage === 'connecting') {
      this.ports.log?.(`add ${short(request.peerFp)}: closed before the code step`)
    }
    this.book.finish(request, 'connection-lost')
  }

  private onFrame(request: PairingRequest, { header }: Frame): void {
    if (header.type === 'add-result') {
      this.onResult(request, header['result'])
      return
    }
    const parsed = this.replyKey(header)
    if (request.stage === 'connecting' && parsed?.fp === request.peerFp) {
      this.onReply(request, parsed, String(header['nonce']))
      return
    }
    this.ports.log?.(unexpectedLine(request, header.type, parsed))
    this.book.finish(request, 'connection-lost')
  }

  // The key is the one that was announced, or it is no one's. The name inside
  // the reply is never read: it is whatever a relay wrote there.
  private onReply(request: PairingRequest, parsed: Parsed, holderNonce: string): void {
    const { codes, identity, emit } = this.ports
    const exchange = {
      holderFp: request.peerFp,
      adderFp: identity.fp,
      holderNonce,
      adderNonce: request.nonce
    }
    Object.assign(request, {
      peerKey: parsed.key,
      stage: 'enter-code',
      code: codes.pairingCode(exchange)
    })
    request.connection?.send({ type: 'add-reveal', nonce: request.nonce })
    emit(pairingViewOf(request))
  }

  // Nothing is stored until the holder accepts: a declined or expired add
  // leaves both sides as they were.
  private onResult(request: PairingRequest, outcome: unknown): void {
    if (outcome === 'accepted' && request.stage === 'confirming') {
      Object.assign(request, { isStoring: true })
      const { peerKey, peerFp, name } = request
      void this.ports.storeKey(peerKey, peerFp, name).then(() => {
        this.book.finish(request, 'added')
      })
      return
    }
    this.book.finish(request, ENDED_AS.get(outcome) ?? 'cancelled')
  }

  private replyKey(header: Header): Parsed | null {
    return header.type === 'add-reply' ? this.parsedOrNull(header['key']) : null
  }

  private parsedOrNull(text: unknown): Parsed | null {
    try {
      return this.ports.parseKey(String(text))
    } catch {
      return null
    }
  }
}

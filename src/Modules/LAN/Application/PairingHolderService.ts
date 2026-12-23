import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { cleanPeerName } from '../Domain/Peer/cleanPeerName'
import type { Header } from '../Domain/Frame/Header'
import { RateLimit } from '../Domain/Throttle/RateLimit'
import type { PairingBookService } from './PairingBookService'
import type { PairingRequest } from './PairingRequest'
import { pairingViewOf } from './pairingViewOf'
import type { Connection } from './Ports/Connection'
import type { PairingPorts } from './Ports/PairingPorts'
import type { Stage } from './Stage'
import type { Frame } from './Ports/Frame'

type Parsed = ReturnType<PairingPorts['parseKey']>

// A request that never reveals must not hold the one holder slot for two minutes.
const REVEAL_MS = 10_000
const NAME_CHARS = 64
// Each request that never keeps its commitment has still been handed a nonce
// to try a code against: a few, from all addresses together, and no more.
const ABANDONED = { most: 5, windowMs: 600_000, key: '' }
const ENDED_AS: ReadonlyMap<unknown, Stage> = new Map([
  ['mismatched', 'mismatch'],
  ['cancelled', 'cancelled'],
  ['expired', 'expired'],
  ['declined', 'declined']
])

// The side that is asked. It shows the code, and adds the other side only
// once the user has seen the two confirm codes match and said so.
export class PairingHolderService {
  private readonly abandoned = new RateLimit(ABANDONED.most, ABANDONED.windowMs)

  public constructor(
    private readonly ports: PairingPorts,
    private readonly book: PairingBookService
  ) {}

  public receive({ header }: Frame, connection: Connection): void {
    if (header.type === 'add-request') this.onRequest(header, connection)
    else if (header.type === 'add-reveal') this.onReveal(header, connection)
    else this.onResult(header, connection)
  }

  public async confirm(id: string, isAccepted: boolean): Promise<Result<null, 'no-request'>> {
    const request = this.confirming(id)
    if (!request) return err('no-request')
    if (isAccepted) await this.ports.storeKey(request.peerKey, request.peerFp, request.name)
    const verdict = isAccepted ? 'accepted' : 'declined'
    request.connection?.send({ type: 'add-result', ['result']: verdict })
    this.book.finish(request, isAccepted ? 'added' : 'declined', !isAccepted)
    return ok(null)
  }

  public hangUp(connection: Connection): void {
    const request = this.book.byConnection(connection)
    if (!request) return
    if (request.stage === 'waiting') this.noteAbandoned()
    this.book.finish(request, 'connection-lost')
  }

  private noteAbandoned(): void {
    this.abandoned.isAllowed(ABANDONED.key, this.ports.now())
  }

  private confirming(id: string): PairingRequest | null {
    const request = this.book.find(id)
    return request?.role === 'holder' && request.stage === 'confirm' ? request : null
  }

  // Why no request at all is taken just now.
  private closedBecause(): string | null {
    if (!this.ports.isVisible()) return 'not visible'
    const isSpent = this.abandoned.isSpent(ABANDONED.key, this.ports.now())
    return isSpent ? 'too many abandoned requests' : null
  }

  // Why a request is turned away, or the key it came with.
  private keyOrRefusal(header: Header, remote: string): Parsed | string {
    const closed = this.closedBecause()
    if (closed !== null) return closed
    if (this.book.isBusy('holder')) return 'busy with another request'
    if (!this.ports.isRequestAllowed(remote)) return 'rate-limited'
    const parsed = this.parsedOrNull(header['key'])
    if (!parsed) return 'unreadable key'
    return parsed.fp === this.ports.identity.fp ? 'own key' : parsed
  }

  private onRequest(header: Header, connection: Connection): void {
    const { codes, identity, timers, log } = this.ports
    const parsed = this.keyOrRefusal(header, connection.remote ?? '')
    if (typeof parsed === 'string') {
      log?.(`request from ${String(connection.remote)} refused: ${parsed}`)
      connection.destroy()
      return
    }
    const request = this.book.open({
      role: 'holder',
      connection,
      peerFp: parsed.fp,
      peerKey: parsed.key,
      name: cleanPeerName(header['name'], NAME_CHARS),
      commit: String(header['commit']),
      nonce: codes.newNonce(),
      stage: 'waiting'
    })
    request.revealTimer = timers.set(() => {
      if (request.stage !== 'waiting') return
      this.noteAbandoned()
      this.book.finish(request, 'connection-lost', true)
    }, REVEAL_MS)
    connection.send({
      type: 'add-reply',
      key: identity.keyText,
      name: identity.name(),
      nonce: request.nonce
    })
  }

  // The adder committed to its nonce before it saw this side's.
  private onReveal(header: Header, connection: Connection): void {
    const { codes, identity, emit } = this.ports
    const request = this.waitingOn(connection)
    if (!request) return
    if (!codes.isRevealValid(request.commit, header['nonce'])) {
      this.noteAbandoned()
      this.book.finish(request, 'connection-lost')
      return
    }
    const exchange = {
      holderFp: identity.fp,
      adderFp: request.peerFp,
      holderNonce: request.nonce,
      adderNonce: String(header['nonce'])
    }
    Object.assign(request, { code: codes.pairingCode(exchange), stage: 'show-code' })
    emit(pairingViewOf(request))
  }

  private waitingOn(connection: Connection): PairingRequest | null {
    const request = this.book.byConnection(connection)
    if (request?.role === 'holder' && request.stage === 'waiting') return request
    connection.destroy()
    return null
  }

  private onResult(header: Header, connection: Connection): void {
    const request = this.book.byConnection(connection)
    if (request?.role !== 'holder') {
      connection.destroy()
      return
    }
    if (header['result'] !== 'matched' || request.stage !== 'show-code') {
      this.book.finish(request, ENDED_AS.get(header['result']) ?? 'cancelled')
      return
    }
    Object.assign(request, {
      stage: 'confirm',
      confirm: this.ports.codes.confirmCode(request.code)
    })
    this.ports.emit(pairingViewOf(request))
  }

  private parsedOrNull(text: unknown): Parsed | null {
    try {
      return this.ports.parseKey(String(text))
    } catch {
      return null
    }
  }
}

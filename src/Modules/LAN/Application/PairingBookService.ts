import type { PairingRequest } from './PairingRequest'
import { pairingViewOf } from './pairingViewOf'
import type { Connection } from './Ports/Connection'
import type { PairingPorts } from './Ports/PairingPorts'
import type { Stage } from './Stage'

type Opening = Pick<PairingRequest, 'role' | 'peerFp' | 'name' | 'nonce' | 'stage'> &
  Partial<Pick<PairingRequest, 'connection' | 'peerKey' | 'commit'>>

const PAIRING_MS = 120_000

// The adds in progress. Each ends once, by its outcome or after two minutes,
// and its connection is closed when it does.
export class PairingBookService {
  private readonly requests = new Map<string, PairingRequest>()
  private readonly byWire = new WeakMap<Connection, PairingRequest>()

  public constructor(
    private readonly ports: Pick<PairingPorts, 'emit' | 'timers' | 'now' | 'newId'>
  ) {}

  public open(opening: Opening): PairingRequest {
    const { timers, now, newId } = this.ports
    const request: PairingRequest = {
      id: newId(),
      expiresAt: now() + PAIRING_MS,
      isDone: false,
      isStoring: false,
      connection: null,
      timer: null,
      revealTimer: null,
      peerKey: null,
      commit: '',
      code: '',
      confirm: '',
      ...opening
    }
    request.timer = timers.set(() => {
      request.connection?.send({ type: 'add-result', ['result']: 'expired' })
      this.finish(request, 'expired')
    }, PAIRING_MS)
    this.requests.set(request.id, request)
    if (request.connection) this.byWire.set(request.connection, request)
    return request
  }

  // A silent end tells no screen: the user who caused it already knows.
  public finish(request: PairingRequest, stage: Stage, isSilent = false): void {
    if (request.isDone) return
    this.ports.timers.clear(request.timer)
    this.ports.timers.clear(request.revealTimer)
    Object.assign(request, { isDone: true, stage })
    this.requests.delete(request.id)
    request.connection?.close()
    if (!isSilent) this.ports.emit(pairingViewOf(request))
  }

  public finishAll(stage: Stage): void {
    for (const request of Array.from(this.requests.values())) this.finish(request, stage)
  }

  public find(id: string): PairingRequest | undefined {
    return this.requests.get(id)
  }

  public byConnection(connection: Connection): PairingRequest | undefined {
    return this.byWire.get(connection)
  }

  public isBusy(role: PairingRequest['role']): boolean {
    return [...this.requests.values()].some((request) => request.role === role)
  }
}

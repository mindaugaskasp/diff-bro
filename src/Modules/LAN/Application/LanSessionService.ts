import { PeerTable } from '../Domain/Peer/PeerTable'
import type { FrameRouterService } from './FrameRouterService'
import type { ConnectionHandlers } from './Ports/Connection'
import type { Discovery, Heard, Listener, Presence, Sockets } from './Ports/Sockets'
import type { SessionSettings } from './SessionSettings'
import { sessionTimers } from './sessionTimers'

export interface SessionPorts<TSettings extends SessionSettings> {
  readonly settings: TSettings
  readonly selfFp: string
  readonly sockets: Sockets
  readonly frames: FrameRouterService
  readonly onChange: () => void
  readonly log?: ((message: string) => void) | undefined
  readonly now: () => number
}

function presenceOf(settings: SessionSettings, listener: Listener | null): Presence | null {
  const port = listener?.port ?? null
  return settings.isVisible && port !== null && port !== 0 ? { name: settings.name, port } : null
}

function sightingLine(peer: Heard): string {
  const { address, port, source } = peer
  const named = peer.addr ?? 'none'
  return `peer ${peer.fp.slice(0, 8)} at ${address}:${String(port)} (named ${named}, sent from ${source})`
}

function routedThrough(frames: FrameRouterService): ConnectionHandlers {
  return {
    onFrame: (frame, connection): void => {
      frames.route(frame, connection)
    },
    isAccepted: (header) => frames.isAccepted(header),
    onClose: (connection): void => {
      frames.announceClosed(connection)
    }
  }
}

function isShownDifferently(before: SessionSettings, next: SessionSettings): boolean {
  return next.isVisible !== before.isVisible || next.name !== before.name
}

// What is open while sharing is on: one listener and one multicast socket,
// both closed when it turns off. Every change runs in one queue: opening
// awaits, and a quick off must not run while the sockets are still opening.
export class LanSessionService<TSettings extends SessionSettings> {
  public readonly peers: PeerTable
  private current: TSettings
  private addresses: string[] = []
  private listener: Listener | null = null
  private discovery: Discovery | null = null
  private timers: ReturnType<typeof setInterval>[] = []
  private queue: Promise<unknown> = Promise.resolve()
  private readonly peerHandlers: ((fingerprint: string) => void)[] = []

  public constructor(private readonly ports: SessionPorts<TSettings>) {
    this.current = ports.settings
    this.peers = new PeerTable(ports.selfFp)
  }

  public start(): Promise<unknown> {
    return this.serially(() => this.startNow())
  }

  public stop(): Promise<unknown> {
    return this.serially(() => this.stopNow())
  }

  public apply(next: TSettings): Promise<unknown> {
    return this.serially(() => this.applyNow(next))
  }

  public onPeerSeen(handler: (fingerprint: string) => void): void {
    this.peerHandlers.push(handler)
  }

  public isOnline(): boolean {
    return this.addresses.length > 0
  }

  public settings(): TSettings {
    return this.current
  }

  private serially(task: () => Promise<unknown>): Promise<unknown> {
    this.queue = this.queue.catch(() => undefined).then(task)
    return this.queue
  }

  private async startNow(): Promise<void> {
    if (!this.current.isEnabled || this.listener) return
    await this.open()
    this.startTimers()
    this.ports.onChange()
  }

  private async stopNow(): Promise<void> {
    for (const timer of this.timers) clearInterval(timer)
    this.timers = []
    await this.close()
    this.ports.onChange()
  }

  private async applyNow(next: TSettings): Promise<void> {
    const before = this.current
    if (next.isEnabled !== before.isEnabled) return this.toggle(next)
    this.current = next
    await this.refreshPresence(before)
    this.ports.onChange()
  }

  private async toggle(next: TSettings): Promise<void> {
    if (!next.isEnabled) await this.stopNow()
    this.current = next
    if (next.isEnabled) await this.startNow()
    else this.ports.onChange()
  }

  // Hiding says goodbye under the name it had; showing or renaming announces again.
  private async refreshPresence(before: TSettings): Promise<void> {
    if (before.isVisible && !this.current.isVisible) {
      await this.discovery?.sayGoodbye(presenceOf(before, this.listener))
    } else if (isShownDifferently(before, this.current)) {
      void this.discovery?.announce()
    }
  }

  private async open(): Promise<void> {
    const { sockets, frames } = this.ports
    this.addresses = sockets.interfaceAddresses()
    if (this.addresses.length === 0) return
    this.listener = await sockets.listen(this.addresses, routedThrough(frames))
    this.discovery = await this.openDiscovery()
    void this.discovery?.announce()
    void this.discovery?.query()
  }

  // Sharing goes on with the listener alone when the multicast socket cannot open.
  private async openDiscovery(): Promise<Discovery | null> {
    try {
      return await this.ports.sockets.discover({
        addresses: this.addresses,
        presence: () => presenceOf(this.current, this.listener),
        onPeer: (peer) => {
          this.notePeer(peer)
        }
      })
    } catch {
      return null
    }
  }

  private notePeer(peer: Heard): void {
    if (this.peers.noteSighting(peer, this.ports.now()) === 'unchanged') return
    this.ports.log?.(sightingLine(peer))
    for (const handler of this.peerHandlers) handler(peer.fp)
    this.ports.onChange()
  }

  // The listener is closed even when the multicast socket fails to close.
  private async close(): Promise<void> {
    const { discovery, listener } = this
    this.discovery = null
    this.listener = null
    this.addresses = []
    this.peers.clear()
    try {
      await discovery?.sayGoodbye(presenceOf(this.current, listener))
      await discovery?.close()
    } finally {
      await listener?.close()
    }
  }

  private async pollInterfaces(): Promise<void> {
    const found = this.ports.sockets.interfaceAddresses()
    if (!this.current.isEnabled || found.join(',') === this.addresses.join(',')) return
    await this.close()
    await this.open()
    this.ports.onChange()
  }

  private startTimers(): void {
    this.timers = sessionTimers({
      announce: () => void this.discovery?.announce(),
      expire: () => {
        if (this.peers.forgetExpired(this.ports.now()) > 0) this.ports.onChange()
      },
      poll: () => void this.serially(() => this.pollInterfaces()).catch(() => undefined)
    })
  }
}

import type { Header } from '../Domain/Frame/Header'
import type { Connection } from './Ports/Connection'
import type { Frame } from './Ports/Frame'

type Handler = (frame: Frame, connection: Connection) => void
type Check = (header: Header) => boolean
type Closed = (connection: Connection) => void

// Which part of the app answers a frame, by its type. A sender nobody answers
// is dropped.
export class FrameRouterService {
  private readonly handlers = new Map<string, Handler>()
  private readonly checks = new Map<string, Check>()
  private readonly closedHandlers: Closed[] = []

  public on(type: string, handler: Handler): void {
    this.handlers.set(type, handler)
  }

  // Asked once a frame's header is in, before its body is kept.
  public accept(type: string, check: Check): void {
    this.checks.set(type, check)
  }

  public onClosed(handler: Closed): void {
    this.closedHandlers.push(handler)
  }

  public route(frame: Frame, connection: Connection): void {
    const handler = this.handlers.get(frame.header.type)
    if (handler) handler(frame, connection)
    else connection.destroy()
  }

  public isAccepted(header: Header): boolean {
    return this.checks.get(header.type)?.(header) ?? true
  }

  public announceClosed(connection: Connection): void {
    for (const handler of this.closedHandlers) handler(connection)
  }
}

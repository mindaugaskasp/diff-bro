import type { ChannelHost } from '../../../src/Shared/Ipc/registerChannels'

type Listener = (event: unknown, request: unknown) => Promise<unknown>

// The main process's side of IPC, in memory: what was registered, and a way to call it.
export class RecordingHost implements ChannelHost {
  private readonly listeners = new Map<string, Listener>()

  public listen(name: string, listener: Listener): void {
    this.listeners.set(name, listener)
  }

  public async send(name: string, request: unknown): Promise<unknown> {
    const listener = this.listeners.get(name)
    if (!listener) throw new Error(`nothing listens on ${name}`)
    return listener({}, request)
  }
}

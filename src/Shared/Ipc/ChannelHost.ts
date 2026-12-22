export interface ChannelHost {
  listen(name: string, listener: (event: unknown, request: unknown) => Promise<unknown>): void
}

import type { AddressInfo } from 'node:net'

// The port a server is bound to; a pipe, or a server not yet listening, has none.
export function boundPort(bound: AddressInfo | string | null): number {
  return typeof bound === 'object' && bound !== null ? bound.port : 0
}

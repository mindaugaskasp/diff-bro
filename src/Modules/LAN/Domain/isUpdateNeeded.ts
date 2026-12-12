import { LAN_PROTOCOL_VERSION } from './lanProtocolVersion'

// A peer that says nothing of its version speaks the first.
export function isUpdateNeeded(peer: { readonly version?: number | undefined }): boolean {
  return (peer.version ?? 1) < LAN_PROTOCOL_VERSION
}

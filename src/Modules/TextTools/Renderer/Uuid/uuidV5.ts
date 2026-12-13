import { stampUuid } from '../../Domain/Uuid/stampUuid'
import { uuidBytes } from '../../Domain/Uuid/uuidBytes'

const UUID_BYTES = 16

// Deterministic: the SHA-1 of the namespace then the name.
export async function uuidV5(namespace: string, name: string): Promise<string> {
  const named = Uint8Array.from([...uuidBytes(namespace), ...new TextEncoder().encode(name)])
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', named))
  return stampUuid(digest.subarray(0, UUID_BYTES), 5)
}

import type { Identity } from '../../Domain/Identity/Identity'
import type { Rotation } from '../../Domain/Rotation/Rotation'

// The crypto an identity is made and rotated with, and bytes as text.
export interface IdentityCrypto {
  newKeys(): Identity
  fingerprintOf(sign: string, box: string): string
  // Throws for a key that will not parse.
  publicHalvesOf(priv: { sign: string; box: string }): { sign: string; box: string }
  signRotation(halves: {
    oldPriv: { sign: string }
    oldFp: string
    newPriv: { sign: string }
    newFp: string
  }): Rotation
  text(bytes: Uint8Array): string
  bytes(text: string): Uint8Array
}

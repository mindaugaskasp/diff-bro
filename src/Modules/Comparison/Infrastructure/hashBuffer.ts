import { createHash } from 'node:crypto'
import { crc32 } from 'node:zlib'
import { HASH_ALGORITHMS } from '../Domain/FileRead/hashAlgorithms'
import { hexCrc } from './hexCrc'

// Every digest of some bytes already in hand.
export function hashBuffer(bytes: Uint8Array): Record<string, string> {
  const digests: Record<string, string> = { crc32: hexCrc(crc32(bytes)) }
  for (const algorithm of HASH_ALGORITHMS) {
    digests[algorithm] = createHash(algorithm).update(bytes).digest('hex')
  }
  return digests
}

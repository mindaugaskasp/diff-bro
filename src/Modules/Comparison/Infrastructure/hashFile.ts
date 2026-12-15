import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { crc32 } from 'node:zlib'
import { HASH_ALGORITHMS } from '../Domain/FileRead/hashAlgorithms'
import { hexCrc } from './hexCrc'

// The same digests, a chunk at a time: nothing accumulates but the hash
// state, so a gigabyte never has to be in memory.
export async function hashFile(path: string): Promise<Record<string, string>> {
  const hashes = HASH_ALGORITHMS.map((algorithm) => ({ algorithm, hash: createHash(algorithm) }))
  let crc = 0
  for await (const chunk of createReadStream(path)) {
    const bytes: Uint8Array = Buffer.from(chunk)
    for (const { hash } of hashes) hash.update(bytes)
    crc = crc32(bytes, crc)
  }
  const digests: Record<string, string> = { crc32: hexCrc(crc) }
  for (const { algorithm, hash } of hashes) digests[algorithm] = hash.digest('hex')
  return digests
}

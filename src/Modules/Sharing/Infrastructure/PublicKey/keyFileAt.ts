import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { ReadKey } from '../../Application/Ports/KeyReader'
import { importedKeyName } from '../../Domain/KeyName/importedKeyName'
import { rebuiltPublicKey } from '../../Domain/PublicKey/rebuiltPublicKey'
import { fingerprintOf } from './fingerprintOf'
import { keyMaterialOf } from './keyMaterialOf'

const MAX_KEY_FILE_BYTES = 64 * 1024

// A peer's key file: the key rebuilt, its fingerprint recomputed, and a name
// to offer, which is the file's own when the key carries none. Throws for a
// file that is too large or is not a key.
export async function keyFileAt(path: string): Promise<ReadKey> {
  const { size } = await stat(path)
  if (size > MAX_KEY_FILE_BYTES) throw new Error('too large')
  const material = keyMaterialOf(await readFile(path, 'utf8'))
  const named = importedKeyName(material.label)
  return {
    key: rebuiltPublicKey(material),
    fp: fingerprintOf(material.sign, material.box),
    defaultLabel: named === '' ? basename(path).replace(/\.diffbrokey$/i, '') : named
  }
}

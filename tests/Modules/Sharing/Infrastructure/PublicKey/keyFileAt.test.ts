import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { newIdentityKeys } from '../../../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'
import { encodePublicKey } from '../../../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey'
import { keyFileAt } from '../../../../../src/Modules/Sharing/Infrastructure/PublicKey/keyFileAt'
import { removeFolder, temporaryFolder } from '../temporaryFolder'

const CAP_BYTES = 64 * 1024
const { pub } = newIdentityKeys()
const world = { folder: '' }

beforeEach(() => {
  world.folder = temporaryFolder()
})
afterEach(() => {
  removeFolder(world.folder)
})

// A key that would otherwise be accepted, padded with the whitespace its reader trims.
function paddedKeyFile(bytes: number): string {
  const text = encodePublicKey({ ...pub, label: 'Ana' })
  const path = join(world.folder, 'ana.diffbrokey')
  writeFileSync(path, text.padEnd(bytes, ' '))
  return path
}

describe('keyFileAt, at the size cap', () => {
  it('reads a valid key file of exactly the cap', async () => {
    const read = await keyFileAt(paddedKeyFile(CAP_BYTES))
    expect([read.fp, read.defaultLabel]).toEqual([pub.fingerprint, 'Ana'])
  })

  it('refuses the same valid key one byte over the cap, before reading it', async () => {
    await expect(keyFileAt(paddedKeyFile(CAP_BYTES + 1))).rejects.toThrow('too large')
  })
})

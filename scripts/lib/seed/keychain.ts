import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { z } from '../../../src/Shared/Kernel/z.ts'
import type { ProfileFile, Keychain, SealingPort, SeedKeys } from './workerPorts.ts'

// Mirrors how the app keeps the vault key and the identity behind safeStorage.

const PLAIN_PREFIX = 'plain:'
const PRIVATE_MODE = 0o600
const KEY_LOCKED =
  'the vault key could not be unlocked — is the login keychain unlocked?\n' +
  '  (never overwritten: doing so would strand every saved diff and snippet)'

const PrivateKeysSchema = z.object({ sign: z.string(), box: z.string() })
const PublicKeysSchema = z.object({ sign: z.string(), box: z.string(), fingerprint: z.string() })

function openedFromDisk(raw: Buffer, keychain: Keychain): string {
  const isPlain = raw.subarray(0, PLAIN_PREFIX.length).toString() === PLAIN_PREFIX
  // The planted key the app refuses; refusing it here keeps the seed from writing past it.
  if (isPlain && keychain.isEncryptionAvailable()) throw new Error('unavailable')
  return isPlain ? raw.subarray(PLAIN_PREFIX.length).toString() : keychain.decryptString(raw)
}

const sealedForDisk = (json: string, keychain: Keychain): Buffer =>
  keychain.isEncryptionAvailable() ? keychain.encryptString(json) : Buffer.from(PLAIN_PREFIX + json)

export function vaultKeyAt(profileFile: ProfileFile, keychain: Keychain): Buffer {
  const path = profileFile('vault.key')
  if (!existsSync(path)) {
    const key = randomBytes(32).toString('base64')
    writeFileSync(path, sealedForDisk(key, keychain), { mode: PRIVATE_MODE })
    return Buffer.from(key, 'base64')
  }
  try {
    return Buffer.from(openedFromDisk(readFileSync(path), keychain), 'base64')
  } catch (error) {
    throw new Error(KEY_LOCKED, { cause: error })
  }
}

function createdIdentity(
  profileFile: ProfileFile,
  keychain: Keychain,
  sealing: SealingPort
): SeedKeys {
  const { priv, pub } = sealing.newIdentityKeys()
  const sealedKey = sealedForDisk(JSON.stringify(priv), keychain)
  writeFileSync(profileFile('identity.key'), sealedKey, { mode: PRIVATE_MODE })
  writeFileSync(profileFile('identity.pub'), JSON.stringify(pub, null, 2))
  return { priv, pub }
}

export function identityAt(
  profileFile: ProfileFile,
  keychain: Keychain,
  sealing: SealingPort
): SeedKeys {
  const isMissing =
    !existsSync(profileFile('identity.key')) || !existsSync(profileFile('identity.pub'))
  if (isMissing) return createdIdentity(profileFile, keychain, sealing)
  try {
    const priv: unknown = JSON.parse(
      openedFromDisk(readFileSync(profileFile('identity.key')), keychain)
    )
    const pub: unknown = JSON.parse(readFileSync(profileFile('identity.pub'), 'utf-8'))
    return { priv: PrivateKeysSchema.parse(priv), pub: PublicKeysSchema.parse(pub) }
  } catch (error) {
    throw new Error('the identity key could not be unlocked', { cause: error })
  }
}

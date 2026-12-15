import { createCipheriv, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import type { SealedFile } from '../../../../../src/Modules/Sharing/Domain/Sealing/SealedFile'
import { MAX_TTL_MS } from '../../../../../src/Modules/Sharing/Domain/Expiry/maxTtlMs'
import { SHARE_FORMAT } from '../../../../../src/Modules/Sharing/Domain/Sealing/shareFormat'
import { audienceOf } from '../../../../../src/Modules/Sharing/Infrastructure/Sealing/audienceOf'
import { openSealed } from '../../../../../src/Modules/Sharing/Infrastructure/Sealing/openSealed'
import { sealBindings } from '../../../../../src/Modules/Sharing/Infrastructure/Sealing/sealBindings'
import { sealEntry } from '../../../../../src/Modules/Sharing/Infrastructure/Sealing/sealEntry'
import { wrappedContentKey } from '../../../../../src/Modules/Sharing/Infrastructure/Sealing/wrappedContentKey'

const HOUR_MS = 3_600_000
const pem = { type: 'spki', format: 'pem' } as const
const secretPem = { type: 'pkcs8', format: 'pem' } as const

const signing = generateKeyPairSync('ed25519')
const boxing = generateKeyPairSync('x25519')
const sender = {
  priv: { sign: signing.privateKey.export(secretPem).toString() },
  fingerprint: 'fp-ana'
}
const trusted = {
  fingerprint: 'fp-ana',
  label: 'Ana',
  sign: signing.publicKey.export(pem).toString()
}
const reader = {
  priv: { box: boxing.privateKey.export(secretPem).toString() },
  pub: { fingerprint: 'fp-ben' }
}
const recipient = { fingerprint: 'fp-ben', box: boxing.publicKey.export(pem).toString() }

// A file sealed the way sealEntry seals one, around payload bytes of the sender's choosing.
function sealedAround(payload: Buffer): SealedFile {
  const audience = audienceOf([recipient.fingerprint])
  const signature = sign(null, sealBindings.signedBytes(payload, audience), signing.privateKey)
  const envelope = {
    payload: payload.toString('base64'),
    signer: sender.fingerprint,
    signature: signature.toString('base64')
  }
  const contentKey = randomBytes(32)
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', contentKey, nonce)
  cipher.setAAD(sealBindings.content(audience))
  const sealed = Buffer.concat([cipher.update(JSON.stringify(envelope)), cipher.final()])
  const ephemeral = generateKeyPairSync('x25519')
  return {
    format: SHARE_FORMAT,
    to: [recipient.fingerprint],
    epk: ephemeral.publicKey.export(pem).toString(),
    keys: [wrappedContentKey(contentKey, ephemeral.privateKey, { recipient, audience })],
    iv: nonce.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: sealed.toString('base64')
  }
}

const entryNow = (): object => ({
  name: 'notes',
  createdAt: Date.now(),
  expiresAt: Date.now() + HOUR_MS
})

describe('openSealed, against a sender the reader trusts', () => {
  it('opens what sealEntry seals, and the hand-made seal alike', () => {
    const entry = entryNow()
    expect(openSealed(sealEntry(entry, sender, recipient), reader, [trusted])).toMatchObject({
      ok: true,
      entry,
      from: 'Ana'
    })
    const handMade = sealedAround(Buffer.from(JSON.stringify(entry)))
    expect(openSealed(handMade, reader, [trusted])).toMatchObject({
      ok: true,
      entry,
      signer: 'fp-ana'
    })
  })

  it('refuses a signed payload that is not JSON as no share file', () => {
    expect(openSealed(sealedAround(Buffer.from('not json {')), reader, [trusted])).toEqual({
      error: 'not-a-share-file'
    })
  })

  it('refuses a signed entry past its lifetime, naming who sent it', () => {
    const stale = {
      name: 'notes',
      createdAt: Date.now() - 2 * HOUR_MS,
      expiresAt: Date.now() - HOUR_MS
    }
    expect(openSealed(sealedAround(Buffer.from(JSON.stringify(stale))), reader, [trusted])).toEqual(
      { error: 'expired', from: 'Ana' }
    )
  })

  it('refuses a signed lifetime past the one-week ceiling', () => {
    const createdAt = Date.now()
    const long = { name: 'notes', createdAt, expiresAt: createdAt + MAX_TTL_MS + HOUR_MS }
    expect(openSealed(sealedAround(Buffer.from(JSON.stringify(long))), reader, [trusted])).toEqual({
      error: 'invalid-ttl',
      from: 'Ana'
    })
  })

  it('refuses the file once one byte of its ciphertext changes', () => {
    const file = sealedAround(Buffer.from(JSON.stringify(entryNow())))
    const bytes = Buffer.from(file.ciphertext, 'base64')
    bytes.writeUInt8(bytes.readUInt8(0) ^ 1, 0)
    expect(
      openSealed({ ...file, ciphertext: bytes.toString('base64') }, reader, [trusted])
    ).toEqual({ error: 'tampered' })
  })
})

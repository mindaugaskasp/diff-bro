import { createCipheriv, createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { SNIPPET_FORMAT } from '../../../../../src/Modules/Sharing/Domain/SnippetBundle/snippetFormat'
import { openSnippets } from '../../../../../src/Modules/Sharing/Infrastructure/SnippetBundle/openSnippets'
import { sealSnippets } from '../../../../../src/Modules/Sharing/Infrastructure/SnippetBundle/sealSnippets'
import type { KeyDeriver } from '../../../../../src/Shared/Ports/KeyDeriver'

const COST = { N: 2, r: 1, p: 1 }
const PASSPHRASE = 'correct horse battery'
const pem = { type: 'spki', format: 'pem' } as const
const secretPem = { type: 'pkcs8', format: 'pem' } as const

const deriver: KeyDeriver = {
  pinnedCost: COST,
  costFrom: () => COST,
  deriveKey: (passphrase, salt) =>
    Promise.resolve(createHash('sha256').update(passphrase).update(salt).digest())
}
const secret = { passphrase: PASSPHRASE, deriver }
const signing = generateKeyPairSync('ed25519')
const signerKey = signing.publicKey.export(pem).toString()
const sender = {
  priv: { sign: signing.privateKey.export(secretPem).toString() },
  pub: { sign: signerKey, fingerprint: 'fp-ana' }
}
const BUNDLE = { snippets: [{ name: 'hello', content: 'print(1)' }] }

// A snippet file under the passphrase around whatever envelope its maker chose.
async function sealedAround(envelope: unknown): Promise<object> {
  const salt = randomBytes(16)
  const nonce = randomBytes(12)
  const cipher = createCipheriv(
    'aes-256-gcm',
    await deriver.deriveKey(PASSPHRASE, salt, COST),
    nonce
  )
  const sealed = Buffer.concat([cipher.update(JSON.stringify(envelope)), cipher.final()])
  return {
    format: SNIPPET_FORMAT,
    kdf: COST,
    salt: salt.toString('base64'),
    iv: nonce.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: sealed.toString('base64')
  }
}

const signedEnvelope = (payload: Buffer): object => ({
  payload: payload.toString('base64'),
  signer: 'fp-ana',
  signerKey,
  signature: sign(null, payload, signing.privateKey).toString('base64')
})

describe('openSnippets, for a file whose passphrase is right', () => {
  it('opens a sealed bundle, and the hand-made seal alike', async () => {
    const sealed = await sealSnippets(BUNDLE, secret, sender)
    await expect(openSnippets(sealed, secret)).resolves.toEqual({
      ok: true,
      bundle: BUNDLE,
      signer: null
    })
    const handMade = await sealedAround(signedEnvelope(Buffer.from(JSON.stringify(BUNDLE))))
    await expect(
      openSnippets(handMade, secret, [{ sign: signerKey, fingerprint: 'fp-ana' }])
    ).resolves.toEqual({ ok: true, bundle: BUNDLE, signer: 'fp-ana' })
  })

  it('refuses an envelope that is not an object as unsigned', async () => {
    await expect(openSnippets(await sealedAround(42), secret)).resolves.toEqual({
      error: 'bad-signature'
    })
  })

  it('refuses a signed payload that is not JSON as corrupted', async () => {
    const file = await sealedAround(signedEnvelope(Buffer.from('not json {')))
    await expect(openSnippets(file, secret)).resolves.toEqual({ error: 'corrupted' })
  })

  it('refuses a payload changed after it was signed', async () => {
    const envelope = {
      ...signedEnvelope(Buffer.from(JSON.stringify(BUNDLE))),
      payload: Buffer.from('{}').toString('base64')
    }
    await expect(openSnippets(await sealedAround(envelope), secret)).resolves.toEqual({
      error: 'bad-signature'
    })
  })

  it('refuses under a wrong passphrase', async () => {
    const sealed = await sealSnippets(BUNDLE, secret, sender)
    await expect(openSnippets(sealed, { passphrase: 'wrong', deriver })).resolves.toEqual({
      error: 'wrong-passphrase'
    })
  })

  it('refuses a tag cut short as a wrong passphrase, though GCM would check the bytes it has', async () => {
    const sealed = await sealSnippets(BUNDLE, secret, sender)
    const tag = Buffer.from(sealed.tag, 'base64').subarray(0, 4)
    await expect(openSnippets({ ...sealed, tag: tag.toString('base64') }, secret)).resolves.toEqual(
      {
        error: 'wrong-passphrase'
      }
    )
  })
})

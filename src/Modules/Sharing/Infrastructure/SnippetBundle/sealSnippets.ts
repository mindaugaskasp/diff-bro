import { createCipheriv, createPrivateKey, randomBytes, sign } from 'node:crypto'
import type { KeyDeriver } from '../../../../Shared/Ports/KeyDeriver'
import { SNIPPET_FORMAT } from '../../Domain/SnippetBundle/snippetFormat'
import type { SnippetFile } from './SnippetFile'

export interface SnippetSigner {
  readonly priv: { readonly sign: string }
  readonly pub: { readonly sign: string; readonly fingerprint: string }
}

const SALT_BYTES = 16
const NONCE_BYTES = 12

// The signer's key and signature travel inside, so opening needs only the
// passphrase. That proves the payload was not altered, not that its signer
// is trusted.
function signedEnvelope(bundle: unknown, sender: SnippetSigner): Buffer {
  const payload = Buffer.from(JSON.stringify(bundle))
  const signature = sign(null, payload, createPrivateKey(sender.priv.sign))
  const signer = { signer: sender.pub.fingerprint, signerKey: sender.pub.sign }
  const signed = {
    payload: payload.toString('base64'),
    ...signer,
    signature: signature.toString('base64')
  }
  return Buffer.from(JSON.stringify(signed))
}

// Snippets as a signed file under a passphrase. Unlike a sealed diff it has
// no lifetime.
export async function sealSnippets(
  bundle: unknown,
  secret: { readonly passphrase: string; readonly deriver: KeyDeriver },
  sender: SnippetSigner
): Promise<SnippetFile> {
  const salt = randomBytes(SALT_BYTES)
  const key = await secret.deriver.deriveKey(secret.passphrase, salt, secret.deriver.pinnedCost)
  const nonce = randomBytes(NONCE_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key, nonce)
  const sealed = Buffer.concat([cipher.update(signedEnvelope(bundle, sender)), cipher.final()])
  return {
    format: SNIPPET_FORMAT,
    kdf: secret.deriver.pinnedCost,
    salt: salt.toString('base64'),
    iv: nonce.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: sealed.toString('base64')
  }
}

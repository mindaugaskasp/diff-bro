import { createDecipheriv, createPublicKey, verify } from 'node:crypto'
import type { KdfCost, KeyDeriver } from '../../../../Shared/Ports/KeyDeriver'
import { bundleRefusal } from '../../Domain/SnippetBundle/bundleRefusal'
import { SNIPPET_FORMAT } from '../../Domain/SnippetBundle/snippetFormat'
import type { OpenedSnippets } from './OpenedSnippets'

type Fields = Readonly<Record<string, unknown>>

const bytesOf = (text: unknown): Buffer => Buffer.from(String(text), 'base64')
const refusalOf = (error: string): OpenedSnippets => ({ error })
const TAG_BYTES = 16

// The file's own shape, before any crypto runs on it.
function sealedFields(file: unknown): Fields | null {
  if (typeof file !== 'object' || file === null) return null
  const fields: Fields = { ...file }
  const isSealed = ['salt', 'iv', 'tag', 'ciphertext'].every(
    (name) => typeof fields[name] === 'string'
  )
  return fields['format'] === SNIPPET_FORMAT && isSealed ? fields : null
}

function envelopeOf(file: Fields, key: Uint8Array): Fields {
  const decipher = createDecipheriv('aes-256-gcm', key, bytesOf(file['iv']), {
    authTagLength: TAG_BYTES
  })
  decipher.setAuthTag(bytesOf(file['tag']))
  const opened = Buffer.concat([decipher.update(bytesOf(file['ciphertext'])), decipher.final()])
  const envelope: unknown = JSON.parse(opened.toString())
  return typeof envelope === 'object' && envelope !== null ? { ...envelope } : {}
}

// By the key the file carries. A failure of any kind is a refusal.
function isPayloadSigned(envelope: Fields): boolean {
  try {
    const key = createPublicKey(String(envelope['signerKey']))
    return verify(null, bytesOf(envelope['payload']), key, bytesOf(envelope['signature']))
  } catch {
    return false
  }
}

// Who signed it, from the local trust store by the signing key the file
// carries, never by the fingerprint it states: that is a claim the sender
// writes, and a fingerprint is public. Null is the honest answer for a bundle
// from a stranger.
function trustedSigner(trusted: unknown, signerKey: unknown): string | null {
  const keys: unknown[] = Array.isArray(trusted) ? trusted : []
  const match = keys.find((key) => Reflect.get(Object(key), 'sign') === signerKey)
  return match ? String(Reflect.get(Object(match), 'fingerprint')) : null
}

function bundleOf(envelope: Fields, trusted: unknown): OpenedSnippets {
  if (!isPayloadSigned(envelope)) return refusalOf('bad-signature')
  try {
    const bundle: unknown = JSON.parse(bytesOf(envelope['payload']).toString())
    // Decryptable and signed is still not trusted-shaped.
    const refusal = bundleRefusal(bundle)
    if (refusal) return refusalOf(refusal)
    return { ok: true, bundle, signer: trustedSigner(trusted, envelope['signerKey']) }
  } catch {
    return refusalOf('corrupted')
  }
}

async function openedWith(
  file: Fields,
  secret: { key: () => Promise<Uint8Array> }
): Promise<Fields | null> {
  try {
    return envelopeOf(file, await secret.key())
  } catch {
    return null
  }
}

export async function openSnippets(
  file: unknown,
  secret: { readonly passphrase: string; readonly deriver: KeyDeriver },
  trusted: unknown = []
): Promise<OpenedSnippets> {
  const fields = sealedFields(file)
  const cost: KdfCost | null = fields ? secret.deriver.costFrom(fields['kdf']) : null
  if (!fields || !cost) return refusalOf('not-a-snippet-file')
  const key = (): Promise<Uint8Array> =>
    secret.deriver.deriveKey(secret.passphrase, bytesOf(fields['salt']), cost)
  const envelope = await openedWith(fields, { key })
  return envelope ? bundleOf(envelope, trusted) : refusalOf('wrong-passphrase')
}

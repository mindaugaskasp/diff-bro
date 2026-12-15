import {
  createCipheriv,
  createPrivateKey,
  generateKeyPairSync,
  randomBytes,
  sign
} from 'node:crypto'
import type { SealedFile } from '../../Domain/Sealing/SealedFile.ts'
import { SHARE_FORMAT } from '../../Domain/Sealing/shareFormat.ts'
import { audienceOf } from './audienceOf.ts'
import { sealBindings } from './sealBindings.ts'
import { type Recipient, wrappedContentKey } from './wrappedContentKey.ts'

export interface Signer {
  readonly priv: { readonly sign: string }
  readonly fingerprint: string
}

const NONCE_BYTES = 12
const KEY_BYTES = 32

function isRecipient(given: unknown): given is Recipient {
  if (typeof given !== 'object' || given === null) return false
  return Boolean(Reflect.get(given, 'fingerprint')) && Boolean(Reflect.get(given, 'box'))
}

// One recipient or several, each named once, in the order the file lists them.
function recipientsIn(given: unknown): Recipient[] {
  const named = (Array.isArray(given) ? given : [given]).filter(isRecipient)
  const unique = new Map(named.map((recipient) => [recipient.fingerprint, recipient]))
  return Array.from(unique.values()).toSorted((first, second) =>
    first.fingerprint < second.fingerprint ? -1 : 1
  )
}

// The signed envelope: the payload, who signed it, and a signature that
// names the whole audience.
function signedEnvelope(entry: unknown, sender: Signer, audience: string): Buffer {
  const payload = Buffer.from(JSON.stringify(entry))
  const signed = sign(
    null,
    sealBindings.signedBytes(payload, audience),
    createPrivateKey(sender.priv.sign)
  )
  const inner = { payload: payload.toString('base64'), signer: sender.fingerprint }
  return Buffer.from(JSON.stringify({ ...inner, signature: signed.toString('base64') }))
}

// Sign, then encrypt: a signed envelope under a random content key, which is
// wrapped for each recipient. Both layers bind the audience, so a signed
// payload cannot be sealed again or addressed to anyone else.
export function sealEntry(entry: unknown, sender: Signer, recipients: unknown): SealedFile {
  const audienceMembers = recipientsIn(recipients)
  if (audienceMembers.length === 0) throw new Error('sealEntry: no recipients')
  const audience = audienceOf(audienceMembers.map((recipient) => recipient.fingerprint))
  const contentKey = randomBytes(KEY_BYTES)
  const nonce = randomBytes(NONCE_BYTES)
  const cipher = createCipheriv('aes-256-gcm', contentKey, nonce)
  cipher.setAAD(sealBindings.content(audience))
  const sealed = Buffer.concat([
    cipher.update(signedEnvelope(entry, sender, audience)),
    cipher.final()
  ])
  const ephemeral = generateKeyPairSync('x25519')
  return {
    format: SHARE_FORMAT,
    to: audienceMembers.map((recipient) => recipient.fingerprint),
    epk: ephemeral.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    keys: audienceMembers.map((recipient) =>
      wrappedContentKey(contentKey, ephemeral.privateKey, { recipient, audience })
    ),
    iv: nonce.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: sealed.toString('base64')
  }
}

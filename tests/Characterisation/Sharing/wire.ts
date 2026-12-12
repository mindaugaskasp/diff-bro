// The sealed file's wire format, written out with the platform's own crypto
// and nothing of the app's: the suite uses it to take a sealed file apart and
// to build the forgeries an attacker could. It is also the format's pin.
import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes
} from 'node:crypto'
import type { Identity, SealedFile, TrustedKey, WrappedKey } from './sealingSubject'

const FORMAT = 'diffbro-share/4'

const bytesOf = (text: string): Buffer => Buffer.from(text, 'base64')
const wrapKeyOf = (secret: Buffer, salt: Buffer): Buffer =>
  Buffer.from(hkdfSync('sha256', secret, salt, FORMAT, 32))

// What the signature covers: the payload, then the audience.
export interface Inner {
  readonly payload: string
  readonly signer: string
  readonly signature: string
}

function gcmOpened(
  sealed: { key: Buffer; iv: string; tag: string; bound: string },
  text: string
): Buffer {
  const decipher = createDecipheriv('aes-256-gcm', sealed.key, bytesOf(sealed.iv))
  decipher.setAAD(Buffer.from(sealed.bound))
  decipher.setAuthTag(bytesOf(sealed.tag))
  return Buffer.concat([decipher.update(bytesOf(text)), decipher.final()])
}

// The content key a recipient unwraps from a file, given the audience it was bound to.
function contentKeyOf(file: SealedFile, reader: Identity, audience: string): Buffer {
  const mine = file.keys.find((wrapped) => wrapped.to === reader.pub.fingerprint)
  if (!mine) throw new Error('no wrapped key for this reader')
  const secret = diffieHellman({
    privateKey: createPrivateKey(reader.priv.box),
    publicKey: createPublicKey(file.epk)
  })
  const bound = `${FORMAT}|${reader.pub.fingerprint}|${audience}`
  return gcmOpened(
    { key: wrapKeyOf(secret, bytesOf(mine.salt)), iv: mine.iv, tag: mine.tag, bound },
    mine.key
  )
}

// The signed envelope inside a file, as a recipient reads it.
export function innerOf(file: SealedFile, reader: Identity, audience: string): Inner {
  const key = contentKeyOf(file, reader, audience)
  const bound = `${FORMAT}|${audience}`
  const opened = gcmOpened({ key, iv: file.iv, tag: file.tag, bound }, file.ciphertext)
  const envelope: unknown = JSON.parse(opened.toString())
  const [payload, signer, signature] = ['payload', 'signer', 'signature'].map((field): unknown =>
    Reflect.get(Object(envelope), field)
  )
  return { payload: String(payload), signer: String(signer), signature: String(signature) }
}

function wrappedFor(
  ...[contentKey, ephemeral, recipient, audience]: [
    Buffer,
    ReturnType<typeof generateKeyPairSync>,
    TrustedKey,
    string
  ]
): WrappedKey {
  const secret = diffieHellman({
    privateKey: ephemeral.privateKey,
    publicKey: createPublicKey(recipient.box)
  })
  const salt = randomBytes(16)
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', wrapKeyOf(secret, salt), nonce)
  cipher.setAAD(Buffer.from(`${FORMAT}|${recipient.fingerprint}|${audience}`))
  const wrapped = Buffer.concat([cipher.update(contentKey), cipher.final()])
  return {
    to: recipient.fingerprint,
    salt: salt.toString('base64'),
    iv: nonce.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    key: wrapped.toString('base64')
  }
}

// A well-formed file around an envelope, sealed afresh for whoever is named
// under the audience given: what someone who can read one file can make.
export function resealedFile(
  inner: Inner,
  recipients: readonly TrustedKey[],
  audience: string
): SealedFile {
  const contentKey = randomBytes(32)
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', contentKey, nonce)
  cipher.setAAD(Buffer.from(`${FORMAT}|${audience}`))
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(inner)), cipher.final()])
  const ephemeral = generateKeyPairSync('x25519')
  return {
    format: FORMAT,
    to: recipients.map((recipient) => recipient.fingerprint),
    epk: String(ephemeral.publicKey.export({ type: 'spki', format: 'pem' })),
    keys: recipients.map((recipient) => wrappedFor(contentKey, ephemeral, recipient, audience)),
    iv: nonce.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64')
  }
}

// One bit of a base64 field flipped.
export function flippedBit(text: string): string {
  const bytes = bytesOf(text)
  bytes[0] = (bytes[0] ?? 0) ^ 0x01
  return bytes.toString('base64')
}

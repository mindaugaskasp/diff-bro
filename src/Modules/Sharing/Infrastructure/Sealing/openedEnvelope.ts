import { createDecipheriv, createPrivateKey, createPublicKey, diffieHellman } from 'node:crypto'
import type { SealedFile } from '../../Domain/Sealing/SealedFile'
import type { WrappedKey } from '../../Domain/Sealing/WrappedKey'
import { sealBindings } from './sealBindings'

export interface Reader {
  readonly priv: { readonly box: string }
  readonly pub: { readonly fingerprint: string }
}

export interface Envelope {
  readonly payload: unknown
  readonly signer: unknown
  readonly signature: unknown
}

const bytesOf = (text: unknown): Buffer => Buffer.from(String(text), 'base64')
// A shorter tag would be checked as far as it goes, which is not far.
const TAG = { authTagLength: 16 } as const

function contentKeyOf(
  file: SealedFile,
  reader: Reader,
  { mine, audience }: { mine: WrappedKey; audience: string }
): Buffer {
  const secret = diffieHellman({
    privateKey: createPrivateKey(reader.priv.box),
    publicKey: createPublicKey(file.epk)
  })
  const wrapKey = sealBindings.wrapKey(secret, bytesOf(mine.salt))
  const unwrap = createDecipheriv('aes-256-gcm', wrapKey, bytesOf(mine.iv), TAG)
  unwrap.setAAD(sealBindings.wrappedKey(reader.pub.fingerprint, audience))
  unwrap.setAuthTag(bytesOf(mine.tag))
  return Buffer.concat([unwrap.update(bytesOf(mine.key)), unwrap.final()])
}

// The signed envelope inside a file: the reader's copy of the content key
// unwrapped, then the content. A failed tag at either step means the file, or
// its recipient list, was changed; that is thrown.
export function openedEnvelope(
  file: SealedFile,
  reader: Reader,
  bound: { mine: WrappedKey; audience: string }
): Envelope {
  const decipher = createDecipheriv(
    'aes-256-gcm',
    contentKeyOf(file, reader, bound),
    bytesOf(file.iv),
    TAG
  )
  decipher.setAAD(sealBindings.content(bound.audience))
  decipher.setAuthTag(bytesOf(file.tag))
  const opened = Buffer.concat([decipher.update(bytesOf(file.ciphertext)), decipher.final()])
  const envelope: unknown = JSON.parse(opened.toString())
  const field = (name: string): unknown => Reflect.get(Object(envelope), name)
  return { payload: field('payload'), signer: field('signer'), signature: field('signature') }
}

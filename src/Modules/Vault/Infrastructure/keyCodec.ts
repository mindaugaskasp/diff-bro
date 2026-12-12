import { randomBytes } from 'node:crypto'
import type { KeyMaterial } from '../../../Shared/Kernel/KeyMaterial'
import { brandOf } from '../../../Shared/Kernel/brandOf'
import type { KeyCodec } from '../Application/Ports/KeyCodec'
import { KEY_BYTES } from '../Domain/keyBytes'

const keyOf = (bytes: Uint8Array): KeyMaterial => brandOf<Uint8Array, 'KeyMaterial'>(bytes)

export const keyCodec: KeyCodec = {
  fresh: () => keyOf(randomBytes(KEY_BYTES)),
  text: (key) => Buffer.from(key).toString('base64'),
  fromText: (text) => keyOf(Buffer.from(text, 'base64')),
  utf8: (bytes) => Buffer.from(bytes).toString(),
  utf8Bytes: (text) => Buffer.from(text)
}

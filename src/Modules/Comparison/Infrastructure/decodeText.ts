import chardet from 'chardet'
import { type Decoded, decodeBuffer } from './decodeBuffer'

// A file's bytes as text, in whichever encoding they look to be.
export function decodeText(bytes: Uint8Array): Decoded {
  return decodeBuffer(bytes, chardet.detect(bytes) ?? 'UTF-8')
}

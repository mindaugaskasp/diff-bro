import chardet from 'chardet'
import { TextDecoder } from 'node:util'
import { type Decoded, decodeBuffer } from './decodeBuffer'

// The detector reads every byte: a whole large file held main for seconds.
const SAMPLE_BYTES = 64 * 1024
const ESCAPE = 0x1b
const strictUtf8 = new TextDecoder('utf-8', { fatal: true })

// ISO-2022 is seven-bit and so valid UTF-8; its escapes go to the detector.
function utf8TextOf(bytes: Uint8Array): string | null {
  if (bytes.length === 0 || bytes.includes(ESCAPE)) return null
  try {
    return strictUtf8.decode(bytes)
  } catch {
    return null
  }
}

// A file's bytes as text, in whichever encoding they look to be.
export function decodeText(bytes: Uint8Array): Decoded {
  const text = utf8TextOf(bytes)
  if (text !== null) return { content: text, encoding: 'UTF-8' }
  return decodeBuffer(bytes, chardet.detect(bytes.subarray(0, SAMPLE_BYTES)))
}

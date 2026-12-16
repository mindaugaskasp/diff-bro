import { createDecipheriv } from 'node:crypto'
import type { Box } from '../Domain/Box'

const TAG_BYTES = 16

// The text, or null when authentication fails: metadata that was changed,
// another key, a box that was cut or altered.
export function openText(key: Uint8Array, box: Partial<Box>, bound: string): string | null {
  try {
    const sealed = Buffer.from(String(box.data), 'base64')
    const nonce = Buffer.from(String(box.iv), 'base64')
    const decipher = createDecipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG_BYTES })
    decipher.setAAD(Buffer.from(bound))
    decipher.setAuthTag(sealed.subarray(sealed.length - TAG_BYTES))
    const opened = [
      decipher.update(sealed.subarray(0, sealed.length - TAG_BYTES)),
      decipher.final()
    ]
    return Buffer.concat(opened).toString('utf8')
  } catch {
    return null
  }
}

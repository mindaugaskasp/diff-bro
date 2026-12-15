import { importedKeyName } from '../../Domain/KeyName/importedKeyName'
import { rebuiltPublicKey } from '../../Domain/PublicKey/rebuiltPublicKey'
import { fingerprintOf } from './fingerprintOf'
import { keyMaterialOf } from './keyMaterialOf'
import { MAX_KEY_TEXT_BYTES } from './maxKeyTextBytes'
import type { ParsedKey } from './ParsedKey'

// What chat apps put round a pasted block: code fences with or without a
// language, single backticks, curly quotes, whitespace.
function unwrappedText(raw: string): string {
  const fenced = raw.replaceAll(/[“”]/g, '"').trim()
  const bare = fenced.replace(/^```[a-z]*\s*/i, '').replace(/```$/, '')
  return bare.replaceAll(/^`+|`+$/g, '').trim()
}

// A public key as clipboard text: what Copy produces and a chat message
// brings back. Throws when the text is not a key.
export function parseKeyText(text: unknown): ParsedKey {
  if (typeof text !== 'string' || text.length > MAX_KEY_TEXT_BYTES) throw new Error('too large')
  const stripped = unwrappedText(text)
  if (stripped === '') throw new Error('empty')
  const material = keyMaterialOf(stripped)
  return {
    key: rebuiltPublicKey(material),
    fp: fingerprintOf(material.sign, material.box),
    defaultLabel: importedKeyName(material.label)
  }
}

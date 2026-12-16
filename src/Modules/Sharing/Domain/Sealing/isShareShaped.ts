import type { SealedFile } from './SealedFile.ts'
import { SHARE_FORMAT } from './shareFormat.ts'

type Fields = Readonly<Record<string, unknown>>

const FIELDS: ReadonlySet<string> = new Set([
  'format',
  'to',
  'epk',
  'keys',
  'iv',
  'tag',
  'ciphertext'
])

const isRecord = (given: unknown): given is Fields => typeof given === 'object' && given !== null

function isFingerprintList(given: unknown): boolean {
  return (
    Array.isArray(given) && given.length > 0 && given.every((entry) => typeof entry === 'string')
  )
}

function isThisFormatOnly(file: Fields): boolean {
  return file['format'] === SHARE_FORMAT && Object.keys(file).every((name) => FIELDS.has(name))
}

function hasSealedContent(file: Fields): boolean {
  return [file['epk'], file['iv'], file['tag'], file['ciphertext']].every(Boolean)
}

// Whether a file is a sealed diff of this release's format, with a recipient
// list, wrapped keys and sealed content, and nothing else. Nothing in it is
// trusted yet.
export function isShareShaped(file: unknown): file is SealedFile {
  if (!isRecord(file) || !isThisFormatOnly(file)) return false
  const keys = file['keys']
  const hasKeys = Array.isArray(keys) && keys.length > 0
  return isFingerprintList(file['to']) && hasKeys && hasSealedContent(file)
}

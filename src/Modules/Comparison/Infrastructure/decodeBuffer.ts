import { TextDecoder } from 'node:util'

const FALLBACK = 'UTF-8'

export interface Decoded {
  readonly content: string
  readonly encoding: string
}

function decoderFor(label: string): TextDecoder | null {
  try {
    return new TextDecoder(label)
  } catch {
    return null
  }
}

// A file's bytes as text, by the encoding a detector guessed: a hint, and
// not a promise the platform knows it, so an unknown one falls back to
// UTF-8. The decoder strips a byte order mark and puts U+FFFD for bytes that
// do not decode, and reads ISO-8859-1 as the Windows page a file of that age
// almost always meant.
export function decodeBuffer(bytes: Uint8Array, label: string | null): Decoded {
  const decoder = label === null || label === '' ? null : decoderFor(label)
  return decoder && label !== null
    ? { content: decoder.decode(bytes), encoding: label }
    : { content: new TextDecoder(FALLBACK).decode(bytes), encoding: FALLBACK }
}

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

// The detector's label is a hint: one the platform does not know falls back to UTF-8.
export function decodeBuffer(bytes: Uint8Array, label: string | null): Decoded {
  const decoder = label === null || label === '' ? null : decoderFor(label)
  return decoder && label !== null
    ? { content: decoder.decode(bytes), encoding: label }
    : { content: new TextDecoder(FALLBACK).decode(bytes), encoding: FALLBACK }
}

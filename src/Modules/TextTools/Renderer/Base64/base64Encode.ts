export interface Base64Choices {
  readonly isUrlSafe?: boolean
  // At 76 columns.
  readonly shouldWrap?: boolean
}

function urlSafeOf(standard: string): string {
  return standard.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

// btoa takes Latin-1 only, so the text goes through UTF-8 bytes first.
export function base64Encode(text: string, choices: Base64Choices = {}): string {
  const bytes = new TextEncoder().encode(text)
  const standard = btoa(Array.from(bytes, (byte) => String.fromCodePoint(byte)).join(''))
  const encoded = choices.isUrlSafe === true ? urlSafeOf(standard) : standard
  if (choices.shouldWrap !== true) return encoded
  return encoded.match(/.{1,76}/g)?.join('\n') ?? encoded
}

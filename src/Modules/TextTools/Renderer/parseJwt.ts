export type JwtParts =
  { readonly header: unknown; readonly payload: unknown } | { readonly error: string }

const QUAD = 4

function jsonOf(part: string): unknown {
  const base64 = part.replaceAll('-', '+').replaceAll('_', '/')
  const padded = base64.padEnd(base64.length + ((QUAD - (base64.length % QUAD)) % QUAD), '=')
  const bytes = Uint8Array.from(atob(padded), (character) => character.codePointAt(0) ?? 0)
  return JSON.parse(new TextDecoder().decode(bytes))
}

// Reads the header and the payload. The signature is never verified: a decoder
// shows a token, it does not trust it.
export function parseJwt(token: string): JwtParts {
  const [header = '', payload = ''] = token.trim().split('.')
  if (header === '' || payload === '') {
    return { error: 'Not a JWT — expected header.payload.signature.' }
  }
  try {
    return { header: jsonOf(header), payload: jsonOf(payload) }
  } catch {
    return { error: 'Could not decode the header or payload.' }
  }
}

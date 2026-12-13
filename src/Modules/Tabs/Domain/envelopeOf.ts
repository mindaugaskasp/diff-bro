function parsedOf(raw: unknown): unknown {
  try {
    return JSON.parse(typeof raw === 'string' ? raw : '')
  } catch {
    return null
  }
}

const textAt = (held: unknown, name: string): string | null => {
  const stated: unknown = typeof held === 'object' && held !== null ? Reflect.get(held, name) : null
  return typeof stated === 'string' ? stated : null
}

// The sealed box the session is stored in: a nonce and a ciphertext. Null
// for anything else.
export function envelopeOf(raw: unknown): { ['iv']: string; ['data']: string } | null {
  const parsed = parsedOf(raw)
  const [nonce, sealed] = [textAt(parsed, 'iv'), textAt(parsed, 'data')]
  return nonce === null || sealed === null ? null : { iv: nonce, data: sealed }
}

import type { Clock } from './Clock'
import { TEMPLATE_TOKENS } from './templateTokens'

const BY_TOKEN = new Map(TEMPLATE_TOKENS.map((spec) => [spec.token, spec]))

// What a token stands for now, whatever its case; null for one that is not a
// token.
export function resolvedToken(name: string, clock: Clock = {}): string | null {
  const spec = BY_TOKEN.get(name.toLowerCase())
  return spec ? spec.resolve(clock.now ?? new Date(), clock.locale ?? 'en') : null
}

import { i18n } from './i18n'

// For script code. A template uses $t; pure code never translates: it hands out
// a key and its caller does, so a change of locale stays reactive.
export function t(
  ...[key, args, count]: [string, (Readonly<Record<string, unknown>> | number)?, number?]
): string {
  if (args === undefined) return i18n.global.t(key)
  if (typeof args === 'number') return i18n.global.t(key, args)
  // Named values beside a count pick the plural form and fill it.
  return count === undefined
    ? i18n.global.t(key, { ...args })
    : i18n.global.t(key, { ...args }, count)
}

import { i18n } from './i18n'

// For script code. A template uses $t; pure code never translates: it hands out
// a key and its caller does, so a change of locale stays reactive.
export function t(key: string, args?: Readonly<Record<string, unknown>> | number): string {
  if (args === undefined) return i18n.global.t(key)
  return typeof args === 'number' ? i18n.global.t(key, args) : i18n.global.t(key, { ...args })
}

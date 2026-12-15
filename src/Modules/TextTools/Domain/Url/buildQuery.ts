import type { QueryParam } from './QueryParam'

// Pairs are always component-encoded: a bare & or = in one would break the URL.
export function buildQuery(stem: string, params: readonly QueryParam[]): string {
  const pairs = params
    .filter((param) => param.key !== '' || param.text !== '')
    .map((param) => `${encodeURIComponent(param.key)}=${encodeURIComponent(param.text)}`)
  return pairs.length === 0 ? stem : `${stem}?${pairs.join('&')}`
}

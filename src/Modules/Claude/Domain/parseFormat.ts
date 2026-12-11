import { InputError } from './InputError'

type Format = 'sides' | 'unified'

function argOf(raw: unknown): unknown {
  return typeof raw === 'object' && raw !== null ? Reflect.get(raw, 'format') : undefined
}

// How a saved comparison is asked for: its two sides, unless a unified diff is named.
export function parseFormat(raw: unknown): Format {
  const format = argOf(raw) ?? 'sides'
  if (format === 'sides' || format === 'unified') return format
  throw new InputError('format must be "sides" or "unified"')
}

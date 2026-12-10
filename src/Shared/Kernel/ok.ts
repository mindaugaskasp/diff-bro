import type { Result } from './Result'

export function ok<TValue>(payload: TValue): Result<TValue, never> {
  return { ok: true, value: payload }
}

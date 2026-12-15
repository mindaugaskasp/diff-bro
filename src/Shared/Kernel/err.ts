import type { Result } from './Result'

export function err<TError>(failure: TError): Result<never, TError> {
  return { ok: false, error: failure }
}

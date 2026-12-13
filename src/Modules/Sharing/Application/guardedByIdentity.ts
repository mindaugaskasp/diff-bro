import { IdentityUnavailableError } from '../Domain/Identity/IdentityUnavailableError'

const NAME_REFUSALS = ['name-empty', 'name-too-long']

type Answering<TGiven extends readonly unknown[]> = (...given: TGiven) => Promise<unknown>

function refusalFor(fault: unknown): string | null {
  if (fault instanceof IdentityUnavailableError) return 'identity-unavailable'
  const isNameRefused = fault instanceof Error && NAME_REFUSALS.includes(fault.message)
  return isNameRefused ? fault.message : null
}

// An identity that cannot be loaded, or a key name that is refused, as a
// plain answer. A window does not catch on these channels, so a rejection
// would show the person nothing.
export function guardedByIdentity<TGiven extends readonly unknown[]>(
  run: Answering<TGiven>
): Answering<TGiven> {
  return async (...given) => {
    try {
      return await run(...given)
    } catch (fault) {
      const refusal = refusalFor(fault)
      if (refusal === null) throw fault
      return { error: refusal }
    }
  }
}

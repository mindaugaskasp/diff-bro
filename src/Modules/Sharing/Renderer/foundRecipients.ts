import { rankedMatches } from '../../../Shared/Ui/Search/rankedMatches'
import { sortedRecipients } from './sortedRecipients'

interface Findable {
  readonly fingerprint: string
  readonly label?: unknown
  readonly email?: unknown
}

export interface Search {
  readonly query?: string | undefined
  readonly isEmailOnly?: boolean | undefined
}

// The keys a query finds, best first: a name that starts with it, then one
// that holds it, then an address or a fingerprint. Scored as every other
// search surface scores, so the app agrees with itself. An empty query keeps
// them by name.
export function foundRecipients<TKey extends Findable>(
  keys: readonly TKey[] | null | undefined,
  { query = '', isEmailOnly = false }: Search = {}
): TKey[] {
  const pool = sortedRecipients(keys).filter((key) => !isEmailOnly || Boolean(key.email))
  const searchable = pool.map((key) => ({
    key,
    name: key.label,
    tags: [key.email, key.fingerprint].filter(Boolean)
  }))
  return rankedMatches(query, searchable).map((match) => match.key)
}

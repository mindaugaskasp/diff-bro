import { SQL_SENTINEL } from './sqlSentinel'

export interface MaskedSql {
  readonly masked: string
  readonly literals: readonly string[]
}

const LITERAL = /'(?:[^']|'')*'|"(?:[^"]|"")*"/g

// String literals and quoted identifiers become placeholders, so nothing rewrites them.
export function maskSql(sql: string): MaskedSql {
  const literals: string[] = []
  const masked = sql.replaceAll(LITERAL, (literal) => {
    literals.push(literal)
    return `${SQL_SENTINEL}${String(literals.length - 1)}${SQL_SENTINEL}`
  })
  return { masked, literals }
}

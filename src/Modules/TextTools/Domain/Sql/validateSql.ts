import { maskSql } from './maskSql'
import type { Validity } from '../TextFormat/Validity'

const STATEMENT_START =
  /^(WITH|SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE|MERGE|EXPLAIN|BEGIN|COMMIT|ROLLBACK)\b/i

function hasBalancedParentheses(masked: string): boolean {
  let depth = 0
  for (const character of masked) {
    if (character === '(') depth += 1
    if (character === ')') depth -= 1
    if (depth < 0) return false
  }
  return depth === 0
}

function faultIn(statement: string): string | null {
  if (statement === '') return 'Empty statement'
  if (!STATEMENT_START.test(statement)) return 'Does not start with a SQL statement keyword'
  const { masked } = maskSql(statement)
  // An unbalanced quote is the one that masking left behind.
  if (/['"]/.test(masked)) return 'Unbalanced quote'
  return hasBalancedParentheses(masked) ? null : 'Unbalanced parentheses'
}

// A heuristic, not a parser.
export function validateSql(sql: string): Validity {
  const error = faultIn(sql.trim())
  return error === null ? { isValid: true } : { isValid: false, error }
}

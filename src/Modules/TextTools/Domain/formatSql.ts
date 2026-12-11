import { maskSql } from './maskSql'
import { SQL_SENTINEL } from './sqlSentinel'

// Each starts a line at the left edge.
const CLAUSES = [
  'SELECT',
  'FROM',
  'WHERE',
  'GROUP BY',
  'ORDER BY',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'UNION ALL',
  'UNION',
  'INSERT INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE FROM',
  'RETURNING'
]
// Each starts an indented line.
const JOINERS = [
  'LEFT JOIN',
  'RIGHT JOIN',
  'INNER JOIN',
  'FULL OUTER JOIN',
  'OUTER JOIN',
  'CROSS JOIN',
  'JOIN',
  'ON',
  'AND',
  'OR'
]
const KEYWORDS = [
  ...CLAUSES,
  ...JOINERS,
  'AS',
  'IN',
  'IS',
  'NOT',
  'NULL',
  'LIKE',
  'BETWEEN',
  'EXISTS',
  'DISTINCT',
  'COUNT',
  'SUM',
  'AVG',
  'MIN',
  'MAX',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
  'ASC',
  'DESC',
  'WITH'
]

const anyOf = (words: readonly string[]): string =>
  words.map((word) => word.replaceAll(' ', String.raw`\s+`)).join('|')

const CLAUSE = new RegExp(String.raw`\s*\b(${anyOf(CLAUSES)})\b`, 'gi')
const JOINER = new RegExp(String.raw`\s*\b(${anyOf(JOINERS)})\b`, 'gi')
const KEYWORD = new RegExp(String.raw`\b(${anyOf(KEYWORDS)})\b`, 'gi')
const PLACEHOLDER = new RegExp(String.raw`${SQL_SENTINEL}(\d+)${SQL_SENTINEL}`, 'g')

function reflow(masked: string): string {
  return masked
    .replaceAll(/\s+/g, ' ')
    .trim()
    .replaceAll(CLAUSE, '\n$1')
    .replaceAll(JOINER, '\n  $1')
    .replaceAll(KEYWORD, (keyword) => keyword.replaceAll(/\s+/g, ' ').toUpperCase())
    .replaceAll(/ *, */g, ', ')
    .replace(/\s*;\s*$/, ';')
}

function unmask(text: string, literals: readonly string[]): string {
  return text.replaceAll(PLACEHOLDER, (_whole, index: string) => literals[Number(index)] ?? '')
}

// A keyword reflow, not a parser.
export function formatSql(sql: string): string {
  const { masked, literals } = maskSql(sql)
  const lines = unmask(reflow(masked), literals)
    .split('\n')
    .map((line) => line.trimEnd())
  return lines
    .filter((line, index) => line.trim() !== '' || (index > 0 && lines[index - 1]?.trim() !== ''))
    .join('\n')
    .trim()
}

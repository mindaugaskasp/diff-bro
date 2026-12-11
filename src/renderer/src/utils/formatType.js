import { formatJson, formatXml, validateXml } from './textFormats'
import { formatSql, validateSql } from './sqlFormat'

/** @type {ReadonlyArray<{ id: string, labelKey: string }>} */
export const FORMAT_TYPES = [
  { id: 'json', labelKey: 'language.json' },
  { id: 'xml', labelKey: 'language.xml' },
  { id: 'sql', labelKey: 'language.sql' }
]

const IDS = FORMAT_TYPES.map((type) => type.id)
const looksLike = (content) => {
  const head = String(content ?? '').trimStart()[0]
  if (head === '<') return 'xml'
  return 'json'
}

/**
 * The type the select starts on: the snippet's own language when it has a
 * formatter, else what the content looks like.
 * @param {string|undefined} language
 * @param {string} content
 * @returns {string}
 */
export const suggestedFormatType = (language, content) =>
  IDS.includes(language) ? language : looksLike(content)

// formatXml and formatSql reindent whatever they are given, so validity is asked first.
const FORMATTERS = {
  json: formatJson,
  xml: (content) => (validateXml(content).valid ? formatXml(content) : null),
  sql: (content) => (validateSql(content).valid ? formatSql(content) : null)
}

/**
 * @param {string} type
 * @param {string} content
 * @returns {{ ok: true, text: string } | { ok: false }}
 */
export function formatAs(type, content) {
  try {
    const text = Object.hasOwn(FORMATTERS, type) ? FORMATTERS[type](content) : null
    return typeof text === 'string' ? { ok: true, text } : { ok: false }
  } catch {
    return { ok: false }
  }
}

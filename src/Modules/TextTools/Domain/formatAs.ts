import { formatJson } from './formatJson'
import { formatSql } from './formatSql'
import { formatXml } from './formatXml'
import { validateSql } from './validateSql'
import { XmlValidator } from './XmlValidator'

export type Formatted = { readonly ok: true; readonly text: string } | { readonly ok: false }

// The reindenters take anything they are given, so validity is asked first.
const FORMATTERS: Readonly<Record<string, (content: string) => string | null>> = {
  json: formatJson,
  xml: (content) => (new XmlValidator(content).validate().isValid ? formatXml(content) : null),
  sql: (content) => (validateSql(content).isValid ? formatSql(content) : null)
}

export function formatAs(type: string, content: string): Formatted {
  const format = Object.hasOwn(FORMATTERS, type) ? FORMATTERS[type] : undefined
  try {
    const text = format?.(content) ?? null
    return text === null ? { ok: false } : { ok: true, text }
  } catch {
    return { ok: false }
  }
}

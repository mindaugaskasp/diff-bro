import { validateJson } from '../Json/validateJson'
import type { Validity } from './Validity'
import { XmlValidator } from '../Xml/XmlValidator'

export type DetectedFormat = Validity & { readonly kind: 'json' | 'xml' }

// The matching close is required too, so a log line that opens with a bracket is neither.
const JSON_SHAPE = /^(\{.*\}|\[.*\])$/s
const XML_SHAPE = /^<.*>$/s

// HTML leaves its void elements open, which the tag scan would call a mismatch.
// Real XHTML stays on the XML path.
function isHtml(trimmed: string): boolean {
  if (/^<!doctype\s+html\b/i.test(trimmed)) return !/\bDTD\s+XHTML\b/i.test(trimmed)
  return /^<html[\s>]/i.test(trimmed)
}

export function detectTextFormat(content: string): DetectedFormat | null {
  const trimmed = content.trim()
  if (JSON_SHAPE.test(trimmed)) return { kind: 'json', ...validateJson(trimmed) }
  if (!XML_SHAPE.test(trimmed) || isHtml(trimmed)) return null
  return { kind: 'xml', ...new XmlValidator(trimmed).validate() }
}

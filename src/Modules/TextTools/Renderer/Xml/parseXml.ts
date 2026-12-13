import type { Validity } from '../../Domain/TextFormat/Validity'
import type { XmlNode } from '../../Domain/Xml/XmlNode'
import { XmlValidator } from '../../Domain/Xml/XmlValidator'

export type ParsedXml =
  | { readonly root: XmlNode }
  | { readonly error: string; readonly line?: number; readonly column?: number }

function isText(node: ChildNode): boolean {
  return node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE
}

function nodeOf(element: Element): XmlNode {
  const text = [...element.childNodes]
    .filter(isText)
    .map((node) => node.nodeValue ?? '')
    .join('')
  return {
    name: element.nodeName,
    attrs: [...element.attributes].map((attribute) => [attribute.name, attribute.value]),
    children: [...element.children].map((child) => nodeOf(child)),
    text: text.trim()
  }
}

function faultOf(verdict: Validity): ParsedXml {
  const { error = '', line, column } = verdict
  return line === undefined || column === undefined ? { error } : { error, line, column }
}

// DOMParser in text/xml runs nothing and resolves no external entity, and the
// document is never put in the page: it is read into plain nodes and dropped.
export function parseXml(text: string): ParsedXml {
  if (text.trim() === '') return { error: 'Nothing to parse.' }
  // Ours first: a parsererror carries no portable line and column.
  const verdict = new XmlValidator(text).validate()
  if (!verdict.isValid) return faultOf(verdict)
  const parsed = new DOMParser().parseFromString(text, 'text/xml')
  if (parsed.getElementsByTagName('parsererror').length > 0) {
    return { error: 'Could not parse this XML.' }
  }
  return { root: nodeOf(parsed.documentElement) }
}

import { Parser, decode } from 'saxen'
import type { XmlScanner } from '../Application/Ports/XmlScanner'
import { XlsxError } from '../Domain/Xlsx/XlsxError'
import type { XmlSink } from '../Domain/Xlsx/XmlSink'
import type { XmlElement } from '../Domain/Xlsx/XmlElement'

type Attributes = Readonly<Record<string, string | undefined>>

function elementOf(name: string, attributesOf: () => Attributes): XmlElement {
  let attributes: Attributes | null = null
  const attribute = (key: string): string | undefined => {
    attributes ??= attributesOf()
    return attributes[key]
  }
  return {
    name,
    attribute,
    decodedAttribute: (key): string | undefined => {
      const written = attribute(key)
      return written === undefined ? undefined : decode(written)
    }
  }
}

export class SaxenXmlAdapter implements XmlScanner {
  public scan(xml: string, sink: XmlSink, subject: string): void {
    const parser = new Parser()
    parser.on('openTag', (name, attributesOf) => {
      sink.open?.(elementOf(name, attributesOf))
    })
    parser.on('text', (raw, decodeEntities) => {
      sink.text?.({ raw, decode: () => decodeEntities(raw) })
    })
    parser.on('closeTag', (name) => {
      sink.close?.(name)
      if (sink.hasEnough?.()) parser.stop()
    })
    parser.on('error', (fault) => {
      throw new XlsxError('parse', `malformed ${subject}: ${String(fault)}`)
    })
    parser.parse(xml)
  }
}

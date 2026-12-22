import type { XmlSink } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/XmlSink'
import type { XmlElement } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/XmlElement'
import type { XmlText } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/XmlText'

type Attributes = Readonly<Record<string, string>>

const decodeEntities = (written: string): string =>
  written.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>')

function element(name: string, attributes: Attributes = {}): XmlElement {
  return {
    name,
    attribute: (key) => attributes[key],
    decodedAttribute: (key): string | undefined => {
      const written = attributes[key]
      return written === undefined ? undefined : decodeEntities(written)
    }
  }
}

export function chunk(raw: string): XmlText {
  return { raw, decode: () => decodeEntities(raw) }
}

export function open(sink: XmlSink, name: string, attributes: Attributes = {}): void {
  sink.open?.(element(name, attributes))
}

export function close(sink: XmlSink, name: string): void {
  sink.close?.(name)
}

// <name attributes/>, as the events a scanner would send.
export function send(sink: XmlSink, name: string, attributes: Attributes = {}): void {
  open(sink, name, attributes)
  close(sink, name)
}

// <name>text</name>
export function sendText(sink: XmlSink, name: string, text: string): void {
  open(sink, name)
  sink.text?.(chunk(text))
  close(sink, name)
}

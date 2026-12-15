import type { XmlSink } from '../../Domain/Xlsx/XmlSink'

export interface XmlScanner {
  // `subject` names the document in the XlsxError thrown when it is malformed.
  scan(xml: string, sink: XmlSink, subject: string): void
}

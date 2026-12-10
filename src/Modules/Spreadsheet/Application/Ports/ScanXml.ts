import type { XmlSink } from '../../Domain/XmlSink'

// Walks one XML document into a sink. `subject` names the document in the
// XlsxError thrown when it is malformed.
export type ScanXml = (xml: string, sink: XmlSink, subject: string) => void

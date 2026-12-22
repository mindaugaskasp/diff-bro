import type { XmlElement } from './XmlElement'
import type { XmlText } from './XmlText'
export interface XmlSink {
  open?(element: XmlElement): void
  text?(chunk: XmlText): void
  close?(name: string): void
  // True once the sink wants no more of the document.
  hasEnough?(): boolean
}

export interface XmlElement {
  readonly name: string
  // As written in the file, entities undecoded.
  attribute(key: string): string | undefined
  decodedAttribute(key: string): string | undefined
}

export interface XmlText {
  readonly raw: string
  decode(): string
}

export interface XmlSink {
  open?(element: XmlElement): void
  text?(chunk: XmlText): void
  close?(name: string): void
  // True once the sink wants no more of the document.
  hasEnough?(): boolean
}

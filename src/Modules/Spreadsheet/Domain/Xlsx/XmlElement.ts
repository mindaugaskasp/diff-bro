export interface XmlElement {
  readonly name: string
  // As written in the file, entities undecoded.
  attribute(key: string): string | undefined
  decodedAttribute(key: string): string | undefined
}

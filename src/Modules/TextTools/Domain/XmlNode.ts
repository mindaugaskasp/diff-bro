export interface XmlNode {
  readonly name: string
  // In source order.
  readonly attrs: readonly (readonly [string, string])[]
  readonly children: readonly XmlNode[]
  // The element's own text, trimmed.
  readonly text: string
}

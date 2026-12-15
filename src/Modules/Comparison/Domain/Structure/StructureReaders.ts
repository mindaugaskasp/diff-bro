import type { YamlParser } from '../Lockfile/Lock'

export interface XmlElement {
  readonly name: string
  readonly attrs: readonly (readonly [string, string])[]
  readonly children: readonly XmlElement[]
  // The element's own text, trimmed.
  readonly text: string
}

// What reads a structured text: the app's own parsers, handed in.
export interface StructureReaders {
  readonly parseYaml: YamlParser
  readonly parseXml: (text: string) => { readonly root: XmlElement } | { readonly error: string }
  // JSON or XML by what the text is, and whether it is well formed; null
  // for text that is neither.
  readonly detectFormat: (
    text: string
  ) => { readonly kind: string; readonly isValid: boolean } | null
}

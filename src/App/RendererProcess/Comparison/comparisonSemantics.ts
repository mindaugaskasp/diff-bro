import type {
  AdapterPort,
  FormatPort,
  LoadedSide,
  SemanticPort
} from '../../../Modules/Comparison/renderer'
import { delimitedComparable, delimitedKind } from '../../../Modules/Spreadsheet/renderer'
import { formatJson, formatXml } from '../../../Modules/TextTools/renderer'
import { adapterFor } from './adapterFor'
import { detectSnippetLanguage } from '../Snippets/detectSnippetLanguage'
import { formatHintOf } from './formatHintOf'
import { lockPair } from './lockPair'
import { structuredFormatOf, structurePair } from './structureComparison'

export const comparisonAdapters: AdapterPort = {
  kindOf: (file) => adapterFor(file).kind,
  comparableOf: (file) => adapterFor(file).comparableOf(file),
  isSameContent: (file, current) => adapterFor(file).isSameContent(file, current)
}

// A side as named text, for what reads delimited text.
const textSide = (file: LoadedSide | null): { name: string; content?: string } =>
  typeof file?.content === 'string'
    ? { name: file.name, content: file.content }
    : { name: file?.name ?? '' }

export const comparisonSemantics: SemanticPort = {
  structuredFormat: (left, right) => structuredFormatOf(left, right),
  structureDiff: (left, right, kind) => structurePair(left, right, kind),
  lockPair: (left, right) => lockPair(left, right),
  delimiter: (left, right) => delimitedKind(textSide(left), textSide(right)),
  gridOf: (file, delimiter) => delimitedComparable(textSide(file), delimiter).sheets,
  detectLanguage: detectSnippetLanguage
}

export const comparisonFormatter: FormatPort = {
  hintOf: (file, dismissed) => formatHintOf(file, dismissed),
  pretty: (kind, text) => (kind === 'json' ? formatJson(text) : formatXml(text))
}

import {
  type Comparable,
  type ComparisonAdapter,
  type LoadedFile,
  StreamedAdapter,
  TextAdapter,
  resolveAdapter
} from '../../../Modules/Comparison/renderer'
import { isSameWorkbook, workbookComparable } from '../../../Modules/Spreadsheet/renderer'
import { detectSnippetLanguage } from '../Snippets/detectSnippetLanguage'

type Workbook = Parameters<typeof workbookComparable>[0]

// A side as the grid it carries: main parsed the workbook.
function workbookOf(file: LoadedFile | null | undefined): Workbook {
  const sheets: unknown = file?.sheets
  return Array.isArray(sheets) ? { kind: 'spreadsheet', sheets } : { kind: 'spreadsheet' }
}

const workbookAdapter: ComparisonAdapter = {
  id: 'xlsx',
  kind: 'spreadsheet',
  // Only main marks a file as a spreadsheet, after it has parsed one.
  isMatch: (file) => file?.kind === 'spreadsheet',
  comparableOf: (file): Comparable => ({ ...workbookComparable(workbookOf(file)) }),
  isSameContent: (first, second) => isSameWorkbook(workbookOf(first), workbookOf(second))
}

// The first to claim a file reads it, and the text adapter claims any, so
// it stays last. An adapter for a new format goes ahead of it.
const adapters: readonly [ComparisonAdapter, ...ComparisonAdapter[]] = [
  workbookAdapter,
  new StreamedAdapter(),
  new TextAdapter(detectSnippetLanguage)
]

export const adapterFor = (file: LoadedFile | null | undefined): ComparisonAdapter =>
  resolveAdapter(adapters, file)

import {
  type Comparable,
  type ComparisonAdapter,
  type LoadedFile,
  StreamedAdapter,
  TextAdapter,
  resolveAdapter
} from '../../Modules/Comparison/renderer'
import {
  isSameWorkbook,
  isWorkbookFile,
  workbookComparable
} from '../../Modules/Spreadsheet/renderer'
import { detectSnippetLanguage } from './detectSnippetLanguage'

// A loaded file as every adapter here reads it: a spreadsheet side carries
// the grid main parsed.
type AppFile = LoadedFile & Parameters<typeof workbookComparable>[0]

const workbookAdapter: ComparisonAdapter<AppFile> = {
  id: 'xlsx',
  isMatch: (file) => isWorkbookFile(file),
  comparableOf: (file): Comparable => ({ ...workbookComparable(file) }),
  isSameContent: (first, second) => isSameWorkbook(first, second)
}

// The first to claim a file reads it, and the text adapter claims any, so
// it stays last. An adapter for a new format goes ahead of it.
const adapters: readonly [ComparisonAdapter<AppFile>, ...ComparisonAdapter<AppFile>[]] = [
  workbookAdapter,
  new StreamedAdapter(),
  new TextAdapter(detectSnippetLanguage)
]

export const adapterFor = (file: AppFile | null | undefined): ComparisonAdapter<AppFile> =>
  resolveAdapter(adapters, file)

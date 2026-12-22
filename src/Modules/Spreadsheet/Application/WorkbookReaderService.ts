import { CellDisplayFormatter } from '../Domain/NumberFormat/CellDisplayFormatter'
import { CellMetaFactory } from '../Domain/Xlsx/CellMetaFactory'
import { InflationPolicy } from '../Domain/Xlsx/InflationPolicy'
import { isWorkbookPart } from '../Domain/Xlsx/isWorkbookPart'
import { READER_DEFAULTS } from '../Domain/Xlsx/readerDefaults'
import { rejectDoctype } from '../Domain/Xlsx/rejectDoctype'
import { RelationshipsParser } from '../Domain/Xlsx/RelationshipsParser'
import { SharedStringsParser } from '../Domain/Xlsx/SharedStringsParser'
import type { Sheet, Workbook } from '../Domain/Sheet/Sheet'
import { SheetParser } from '../Domain/Xlsx/SheetParser'
import { StylesParser } from '../Domain/Xlsx/StylesParser'
import { WorkbookPartParser } from '../Domain/Xlsx/WorkbookPartParser'
import { XlsxError } from '../Domain/Xlsx/XlsxError'
import type { XmlSink } from '../Domain/Xlsx/XmlSink'
import type { ArchiveInflater } from './Ports/ArchiveInflater'
import type { XmlScanner } from './Ports/XmlScanner'
import type { ReaderLimits } from '../Domain/Xlsx/ReaderLimits'
import type { SheetGrid } from '../Domain/Sheet/SheetGrid'

type Parts = ReadonlyMap<string, Uint8Array>

interface SheetRecipe {
  readonly limits: ReaderLimits
  readonly sharedStrings: readonly string[]
  readonly formatCodes: readonly string[]
  readonly isDate1904: boolean
}

const UTF8 = new TextDecoder('utf-8')
const EMPTY_GRID: SheetGrid = { rows: [], cells: [], hiddenRows: [] }

function textOf(parts: Parts, name: string): string | null {
  const bytes = parts.get(name)
  return bytes ? UTF8.decode(bytes) : null
}

// Read-only: no formula is ever evaluated.
export class WorkbookReaderService {
  public constructor(
    private readonly inflater: ArchiveInflater,
    private readonly scanner: XmlScanner
  ) {}

  public parse(bytes: Uint8Array, limits: Partial<ReaderLimits> = {}): Workbook {
    const caps = { ...READER_DEFAULTS, ...limits }
    const parts = this.partsOf(bytes, caps)
    const workbookXml = textOf(parts, 'xl/workbook.xml')
    if (!workbookXml) throw new XlsxError('format', 'workbook.xml is missing')
    const sharedStrings = this.sharedStringsOf(parts)
    const relations = this.walk(
      textOf(parts, 'xl/_rels/workbook.xml.rels'),
      new RelationshipsParser()
    )
    const outline = this.walk(workbookXml, new WorkbookPartParser())
    const formatCodes = this.walk(textOf(parts, 'xl/styles.xml'), new StylesParser(), 'styles XML')
    const recipe = {
      limits: caps,
      sharedStrings,
      formatCodes: formatCodes.formatCodes(),
      isDate1904: outline.isDate1904()
    }
    const sheets = outline.sheets().map((reference): Sheet => {
      const partName = relations.partFor(reference.relationId)
      const xml = partName === undefined ? null : textOf(parts, partName)
      return { name: reference.name, isHidden: reference.isHidden, ...this.gridOf(xml, recipe) }
    })
    return { sheets }
  }

  private partsOf(bytes: Uint8Array, limits: ReaderLimits): Parts {
    const policy = new InflationPolicy(limits)
    policy.checkInput(bytes.length)
    const parts = this.inflater.inflate(bytes, (entry) => {
      if (!isWorkbookPart(entry.name)) return false
      policy.weigh(entry)
      return !policy.hasRefused()
    })
    policy.checkDeclared()
    policy.checkInflated([...parts.values()].map((part) => part.length))
    return parts
  }

  private sharedStringsOf(parts: Parts): readonly string[] {
    const xml = textOf(parts, 'xl/sharedStrings.xml')
    return this.walk(xml, new SharedStringsParser()).strings()
  }

  private gridOf(xml: string | null, recipe: SheetRecipe): SheetGrid {
    if (!xml) return EMPTY_GRID
    const formatter = new CellDisplayFormatter(recipe.isDate1904)
    const metaFactory = new CellMetaFactory(recipe.formatCodes, formatter)
    const parser = new SheetParser(recipe.limits, recipe.sharedStrings, metaFactory)
    return this.walk(xml, parser, 'sheet XML').grid()
  }

  // A part the archive does not hold leaves its sink as it was built.
  private walk<TSink extends XmlSink>(xml: string | null, sink: TSink, subject = 'XML'): TSink {
    if (!xml) return sink
    rejectDoctype(xml)
    this.scanner.scan(xml, sink, subject)
    return sink
  }
}

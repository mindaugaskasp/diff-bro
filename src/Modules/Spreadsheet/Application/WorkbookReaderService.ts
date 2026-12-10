import { CellDisplayFormatter } from '../Domain/CellDisplayFormatter'
import { CellMetaFactory } from '../Domain/CellMetaFactory'
import { InflationPolicy } from '../Domain/InflationPolicy'
import { isWorkbookPart } from '../Domain/isWorkbookPart'
import { READER_DEFAULTS, type ReaderLimits } from '../Domain/readerDefaults'
import { rejectDoctype } from '../Domain/rejectDoctype'
import { RelationshipsParser } from '../Domain/RelationshipsParser'
import { SharedStringsParser } from '../Domain/SharedStringsParser'
import type { Sheet, SheetGrid, Workbook } from '../Domain/Sheet'
import { SheetParser } from '../Domain/SheetParser'
import { StylesParser } from '../Domain/StylesParser'
import { WorkbookPartParser } from '../Domain/WorkbookPartParser'
import { XlsxError } from '../Domain/XlsxError'
import type { XmlSink } from '../Domain/XmlSink'
import type { InflateArchive } from './Ports/InflateArchive'
import type { ScanXml } from './Ports/ScanXml'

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

// Reads an .xlsx into its sheets. Read-only, and no formula is ever evaluated.
export class WorkbookReaderService {
  public constructor(
    private readonly inflate: InflateArchive,
    private readonly scan: ScanXml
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
    const parts = this.inflate(bytes, (entry) => {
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
    this.scan(xml, sink, subject)
    return sink
  }
}

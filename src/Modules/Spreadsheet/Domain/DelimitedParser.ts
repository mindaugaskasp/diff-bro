export type DelimitedRow = (string | number)[]

export interface DelimitedGrid {
  readonly rows: DelimitedRow[]
  // The row cap was reached before the end of the text.
  readonly isTruncated: boolean
}

const MAX_ROWS = 200_000
const MAX_COLUMNS = 16_384
const BYTE_ORDER_MARK = 0xfe_ff

// Unquoted digits become numbers, so the diff compares them as values. A quoted
// or zero-padded field stays text: that is how an id or a postcode survives.
const NUMERIC = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/

function runEnd(text: string, from: number, delimiter: string): number {
  for (let index = from; index < text.length; index++) {
    const char = text[index]
    if (char === delimiter || char === '\n' || char === '\r') return index
  }
  return text.length
}

// Delimited text (CSV, TSV) as a grid. RFC 4180 quoting: "" escapes a quote, and
// a quoted field may hold delimiters and line breaks.
export class DelimitedParser {
  private rows: DelimitedRow[] = []
  private row: DelimitedRow = []
  private field = ''
  private isFieldQuoted = false
  private isInQuotes = false

  public constructor(
    private readonly delimiter: string,
    private readonly maxRows: number = MAX_ROWS
  ) {}

  public parse(text: string): DelimitedGrid {
    this.reset()
    const body = text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text
    const stoppedAt = this.consume(body)
    if (this.field !== '' || this.row.length > 0) this.endRow()
    return { rows: this.rows, isTruncated: stoppedAt < body.length }
  }

  private reset(): void {
    this.rows = []
    this.row = []
    this.field = ''
    this.isFieldQuoted = false
    this.isInQuotes = false
  }

  private consume(body: string): number {
    let index = 0
    while (index < body.length && this.rows.length < this.maxRows) {
      index = this.isInQuotes ? this.consumeQuoted(body, index) : this.consumePlain(body, index)
    }
    return index
  }

  // Inside a quoted field. Answers the position to go on from.
  private consumeQuoted(body: string, from: number): number {
    const quote = body.indexOf('"', from)
    const end = quote === -1 ? body.length : quote
    this.field += body.slice(from, end)
    if (body[end + 1] === '"') {
      this.field += '"'
      return end + 2
    }
    this.isInQuotes = false
    return end + 1
  }

  private consumePlain(body: string, index: number): number {
    const char = body[index]
    if (char === '"' && this.field === '') return this.openQuote(index)
    if (char === this.delimiter) return this.endField(index)
    if (char === '\n' || char === '\r') return this.endLine(body, index)
    // The character here is literal, a mid-field quote included.
    const end = runEnd(body, index + 1, this.delimiter)
    this.field += body.slice(index, end)
    return end
  }

  private openQuote(index: number): number {
    this.isInQuotes = true
    this.isFieldQuoted = true
    return index + 1
  }

  private endField(index: number): number {
    const isNumber = !this.isFieldQuoted && NUMERIC.test(this.field)
    if (this.row.length < MAX_COLUMNS) this.row.push(isNumber ? Number(this.field) : this.field)
    this.field = ''
    this.isFieldQuoted = false
    return index + 1
  }

  private endLine(body: string, index: number): number {
    this.endRow()
    return index + (body[index] === '\r' && body[index + 1] === '\n' ? 2 : 1)
  }

  private endRow(): void {
    this.endField(0)
    this.rows.push(this.row)
    this.row = []
  }
}
